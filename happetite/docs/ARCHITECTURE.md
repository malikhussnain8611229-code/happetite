# Happetite architecture

## 1. Single-restaurant rule
`Restaurant` is a singleton: primary key fixed to 1 by a CHECK constraint, `delete()` is blocked, `Restaurant.load()` returns it. It holds fees, thresholds and switches. No other table has a restaurant foreign key, there is no restaurant selection, and every manager works on the same catalogue, stock and orders.

## 2. Models (primary keys are `BigAutoField` unless stated)
| App | Model | Purpose / key relations |
|---|---|---|
| accounts | User | Custom user, email login, `role` ADMIN/MANAGER/CUSTOMER/RIDER, verification flags |
| accounts | VerificationCode | Hashed email token / phone OTP / reset token; FK user |
| accounts | UserSession | Lets users list/revoke logins; FK user |
| customers | CustomerProfile | 1:1 user |
| customers | Address | FK customer (PROTECT), soft-deleted, one default per customer (partial unique index) |
| managers | ManagerProfile | 1:1 user |
| managers | ManagerPermissionGrant | FK manager; unique (manager, code). Admin-controlled permissions |
| riders | RiderProfile | 1:1 user, `is_approved`, `is_online` |
| riders | RiderApplication | 1:1 rider; status workflow |
| riders | ApplicationDocument | FK application; encrypted private file, versioned (`is_current`) |
| riders | ApplicationStatusHistory | FK application; append-only |
| riders | IdentityVerification | FK user; CNIC encrypted + keyed hash; partial unique index on verified hash |
| riders | RiderEarning | 1:1 delivery, FK rider |
| restaurant | Restaurant | Singleton settings |
| products | Category, Product, ProductImage | Product FK category (PROTECT); image FK product; archival flags |
| inventory | Inventory | 1:1 product, CHECK quantity >= 0 |
| inventory | StockTransaction | Append-only ledger: FK inventory, product, performed_by, optional order |
| carts | Cart, CartItem | Cart 1:1 customer; item unique (cart, product) |
| orders | Order | FK customer; snapshot of address and amounts; unique (customer, idempotency_key) |
| orders | OrderItem | FK order, product; snapshot name/price/quantity |
| orders | OrderStatusHistory | Previous/new status, user, reason, notes, time |
| orders | CustomerCharge | Delivery fee owed after customer-fault failure (optional policy) |
| deliveries | Delivery | 1:1 order, FK rider; timestamps for each step |
| deliveries | DeliveryAssignment | History of riders offered a job |
| deliveries | ContactAttempt | Rider contact attempts (evidence) |
| deliveries | FailedDeliveryReport | Reason, manager decision, return confirmation, food condition, disposition |
| deliveries | RiderLocation | FK delivery, rider; capped history |
| deliveries | DeliveryMessage | Rider/customer chat while active |
| payments | Payment | 1:1 order; COD status and amounts |
| payments | PaymentHistory, PaymentAdjustment | Append-only ledger of status changes, refunds, shortfalls |
| complaints | Complaint, ComplaintAttachment, ComplaintMessage, ComplaintHistory | Complaint FK customer, optional order, optional assigned manager |
| notifications | Notification | FK recipient (CASCADE) |
| announcements | Announcement | Audience, schedule, expiry |
| reviews | Review | Unique (order, product) |
| audit | AuditLog | Immutable; actor, action, object, metadata, IP |

Relationships: all one-to-one links are `OneToOneField`; many-to-one are `ForeignKey`. There are no many-to-many fields: managers' permissions are modelled with an explicit grant table so each grant records who granted it. History tables use `PROTECT`, so referenced orders, payments and stock history cannot be deleted. Money is `DecimalField`; timestamps are timezone-aware.

## 3. Roles and permissions
* ADMIN: everything, including rider approval, identity documents, settings, audit logs, reports. Only the superuser can create other admins.
* MANAGER: only what the admin grants: `manage_products, manage_categories, manage_inventory, manage_orders, assign_riders, view_tracking, manage_payments, manage_complaints, manage_announcements, view_reports`. Defaults: products, inventory, orders, assign riders, tracking, complaints. Rider applications, settings, audit logs and user management are admin-only and cannot be granted.
* CUSTOMER / RIDER: own data only. Querysets are filtered by owner, so other people's records return 404 (no existence leak). Unapproved riders fail `IsApprovedRider` and the assignment service.

## 4. Order lifecycle
PENDING -> CONFIRMED -> PREPARING -> READY_FOR_PICKUP -> RIDER_ASSIGNED -> PICKED_UP -> ON_THE_WAY -> DELIVERED.
Side exits: REJECTED (from PENDING), CANCELLED_BY_CUSTOMER (PENDING/CONFIRMED), CANCELLED_BY_RESTAURANT / _BY_ADMIN (until pickup), DELIVERY_FAILED / CUSTOMER_UNAVAILABLE / CUSTOMER_REFUSED (from the road) -> RETURNING_TO_RESTAURANT -> RETURNED_TO_RESTAURANT.
The table lives in `apps/orders/state_machine.py` (status -> allowed next status -> roles). It is the only code that writes `Order.status`; each change writes history. DELIVERED needs the customer's 6-digit code (5 wrong guesses lock it; a manager can override, audited).

## 5. Inventory policy
Stock is deducted at checkout under `SELECT ... FOR UPDATE` row locks (ordered by product id to avoid deadlocks), with a ledger row per movement. Automatic restore happens only for cancel/reject while PENDING or CONFIRMED (kitchen not started). After that, stock stays deducted. Returned food is restocked only if staff pick RESTOCK and the condition is INTACT. Low-stock notifications fire when stock crosses the threshold.

## 6. Failed delivery and return
1. Rider arrives (`arrive`) and logs contact attempts (minimum configurable, default 2 for no-answer/unavailable).
2. Rider files a report with a reason; order moves to CUSTOMER_UNAVAILABLE / CUSTOMER_REFUSED / DELIVERY_FAILED; managers are notified.
3. Manager decides RETRY or RETURN (rider may start returning alone after a refusal or after the review window).
4. Rider confirms `returned`; staff `confirm-return` with food condition and disposition, plus a final resolution.
5. Outcome rules: payment becomes FAILED (nothing collected); stock restored only for RESTOCK; the delivery fee becomes a `CustomerCharge` only if `charge_fee_on_customer_fault` is on, and is added to the customer's next order; the rider still earns the flat fee.

## 7. Payments (Cash on Delivery)
PENDING -> COLLECTED (assigned rider, only after DELIVERED) -> VERIFIED, or ADJUSTED when the cash does not match (note required) -> REFUNDED (partial/full, never above collected). The collector cannot verify their own cash. Delivery and payment status are independent.

## 8. Authentication and security
* Session cookie `happetite_session`: HttpOnly, SameSite=Lax (configurable), Secure in production, sliding idle expiry plus an absolute cap, rotated on login. CSRF cookie readable by the frontend and echoed in `X-CSRFToken`; CSRF is enforced on every unsafe request including login.
* Argon2 password hashing, strength validators, login throttling per email+IP and per email, scoped throttles for OTP/orders/location, password change/reset revokes other sessions, enumeration-safe reset.
* Identity documents: re-encoded or PDF-checked, stored encrypted (Fernet) in a private directory with no URL; served only by authorized endpoints and audited. CNIC stored encrypted with a keyed hash for duplicate detection.
* Uploads: type sniffing through Pillow, re-encoding, size and pixel limits, random file names. Multipart accepted only on upload endpoints.
* WebSockets: Origin check, session cookie auth, authorization re-checked on connect and on every message/broadcast, so logout, deactivation, reassignment or delivery completion cut live sockets.
* Mass assignment: role, status, prices and totals are never accepted from clients; serializers declare explicit fields.
* Production: `config.settings.prod` enforces HTTPS redirect, HSTS, secure cookies, requires secrets from the environment. `manage.py check --deploy` is clean.
No system is unhackable; these are layered controls that are tested, not a guarantee.

## 9. Live tracking
Rider sends fixes over `ws/tracking/<order_number>/` (or the HTTP fallback). Server validates range, age (max 120 s old), ordering, throttles (default 3 s), stores a capped history (300/delivery) and broadcasts through Redis. Customers see the rider only after pickup and until completion; staff with `view_tracking` see all active deliveries (`ws/monitor/`). Messages carry `is_stale` when older than 60 s. Optional ETA comes from an OSRM-compatible service with a 2 s timeout; if it fails, `eta_seconds` is null. Clients reconnect and receive a `snapshot` with the latest position. `purge_locations` enforces retention.

## 10. Layout
```
config/            settings (base/dev/prod/test), urls, asgi, routing
apps/<name>/       models, serializers, views, urls, services, (consumers, tests)
apps/common/       auth, permissions, renderer, exceptions, storage, crypto, validators
tests/             pytest suite (115 tests, real PostgreSQL)
scripts/           e2e_demo.py, generate_api_docs.py
deploy/            nginx.conf, scheduler.sh
docs/              this file, SETUP.md, API.md, EXAMPLES.md, openapi.yaml
```
Business logic is in `services.py`; views validate input and call services.

## 11. Decisions and defaults where the brief was open
* Email and phone verification are required before ordering (settings can relax this).
* Rider pay is a flat fee per completed or returned delivery.
* One active delivery per rider by default (`max_active_deliveries_per_rider`).
* Stock deducted at order time (not reserved).
* Customer-fault delivery fee is off by default.
* Managers cannot reach rider applications, settings or audit logs; this is intentional.
* Product images are public files; identity documents and complaint images are private.
* Complaints are visible to managers when unassigned or assigned to them.
