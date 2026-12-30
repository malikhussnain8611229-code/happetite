# Sample requests and responses

Captured from a live run of `scripts/e2e_demo.py` (lists trimmed to one item, secrets redacted).
Unsafe methods send the session cookie and `X-CSRFToken`.

## Admin updates restaurant settings

```http
PATCH /api/v1/restaurant/settings/
```
Request:
```json
{
  "delivery_fee": "150.00",
  "phone": "+924235000000"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "name": "Happetite",
    "phone": "+924235000000",
    "email": "",
    "address": "",
    "latitude": null,
    "longitude": null,
    "currency": "PKR",
    "delivery_fee": "150.00",
    "free_delivery_threshold": null,
    "minimum_order_amount": "0.00",
    "rider_fee_per_delivery": "100.00",
    "is_accepting_orders": true,
    "max_active_deliveries_per_rider": 1,
    "min_contact_attempts": 2,
    "return_wait_minutes": 10,
    "charge_fee_on_customer_fault": false
  }
}
```

## Admin creates a manager

```http
POST /api/v1/admin/managers/
```
Request:
```json
{
  "email": "manager@demo.local",
  "password": "<redacted>",
  "full_name": "Maria Manager",
  "phone": "+923000000001"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 2,
    "email": "manager@demo.local",
    "phone": "+923000000001",
    "full_name": "Maria Manager",
    "role": "MANAGER",
    "is_active": true,
    "is_email_verified": true,
    "is_phone_verified": false,
    "date_joined": "2026-12-15T10:39:22.578296+05:00",
    "employee_code": null,
    "permissions": [
      "assign_riders",
      "..."
    ]
  }
}
```

## Create a category

```http
POST /api/v1/catalog/categories/
```
Request:
```json
{
  "name": "Burgers"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Burgers",
    "description": "",
    "is_active": true,
    "is_archived": false,
    "sort_order": 0
  }
}
```

## Manager creates a product

```http
POST /api/v1/catalog/products/
```
Request:
```json
{
  "name": "Zinger Burger",
  "price": "450.00",
  "category": 1,
  "preparation_minutes": 12
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Zinger Burger",
    "description": "",
    "price": "450.00",
    "category": 1,
    "category_name": "Burgers",
    "images": [],
    "preparation_minutes": 12,
    "is_available": true,
    "is_active": true,
    "is_archived": false,
    "in_stock": false,
    "average_rating": null,
    "created_at": "2026-12-15T10:39:23.019494+05:00",
    "updated_at": "2026-12-15T10:39:23.019513+05:00"
  }
}
```

## Upload a product image

```http
POST /api/v1/catalog/products/1/images/
Content-Type: multipart/form-data   (files omitted)
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "image": "http://127.0.0.1:8000/media/products/2026/12/a6da5502e1a341098352488e4091e43b.png",
    "alt_text": "",
    "is_primary": true
  }
}
```

## Add stock

```http
POST /api/v1/inventory/items/1/add/
```
Request:
```json
{
  "quantity": 40
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "product": 1,
    "product_name": "Zinger Burger",
    "transaction_type": "ADD",
    "quantity_change": 40,
    "previous_quantity": 0,
    "new_quantity": 40,
    "performed_by": 2,
    "performed_by_email": "manager@demo.local",
    "order_number": null,
    "note": "",
    "created_at": "2026-12-15T10:39:23.155441+05:00"
  }
}
```

## Register a customer

```http
POST /api/v1/auth/register/customer/
```
Request:
```json
{
  "email": "customer@demo.local",
  "password": "<redacted>",
  "full_name": "Ali Customer",
  "phone": "+923000000002"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 3,
    "email": "customer@demo.local",
    "phone": "+923000000002",
    "full_name": "Ali Customer",
    "role": "CUSTOMER",
    "is_active": true,
    "is_email_verified": false,
    "is_phone_verified": false,
    "date_joined": "2026-12-15T10:39:23.199408+05:00"
  }
}
```

## Verify email

```http
POST /api/v1/auth/email/verify/
```
Request:
```json
{
  "uid": 3,
  "token": "<redacted>"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "message": "Email verified."
  }
}
```

## Log in (sets the session cookie)

```http
POST /api/v1/auth/login/
```
Request:
```json
{
  "email": "customer@demo.local",
  "password": "<redacted>"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 3,
    "email": "customer@demo.local",
    "phone": "+923000000002",
    "full_name": "Ali Customer",
    "role": "CUSTOMER",
    "is_active": true,
    "is_email_verified": true,
    "is_phone_verified": false,
    "date_joined": "2026-12-15T10:39:23.199408+05:00",
    "csrf_token": "<redacted>"
  }
}
```

## Request a phone OTP

```http
POST /api/v1/auth/phone/send-otp/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "message": "Code sent."
  }
}
```

## Verify phone

```http
POST /api/v1/auth/phone/verify/
```
Request:
```json
{
  "code": "201666"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "message": "Phone verified."
  }
}
```

## Search the menu

```http
GET /api/v1/catalog/products/?search=zinger
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "count": 1,
    "next": null,
    "previous": null,
    "results": [
      {
        "id": 1,
        "name": "Zinger Burger",
        "description": "",
        "price": "450.00",
        "category": 1,
        "category_name": "Burgers",
        "images": [
          {
            "id": 1,
            "image": "http://127.0.0.1:8000/media/products/2026/12/a6da5502e1a341098352488e4091e43b.png",
            "alt_text": "",
            "is_primary": true
          }
        ],
        "preparation_minutes": 12,
        "is_available": true,
        "is_active": true,
        "is_archived": false,
        "in_stock": true,
        "average_rating": null,
        "created_at": "2026-12-15T10:39:23.019494+05:00",
        "updated_at": "2026-12-15T10:39:23.019513+05:00"
      }
    ]
  }
}
```

## Add a delivery address

```http
POST /api/v1/customer/addresses/
```
Request:
```json
{
  "recipient_name": "Ali",
  "phone": "+923000000002",
  "line1": "12 Canal Road",
  "city": "Lahore",
  "latitude": "31.520400",
  "longitude": "74.358700"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "label": "Home",
    "recipient_name": "Ali",
    "phone": "+923000000002",
    "line1": "12 Canal Road",
    "line2": "",
    "city": "Lahore",
    "instructions": "",
    "latitude": "31.520400",
    "longitude": "74.358700",
    "is_default": true,
    "created_at": "2026-12-15T10:39:23.774982+05:00",
    "updated_at": "2026-12-15T10:39:23.775001+05:00"
  }
}
```

## Rider applies with documents

```http
POST /api/v1/rider/application/
Content-Type: multipart/form-data   (files omitted)
```
Request:
```json
{
  "full_name": "Bilal Rider",
  "phone": "+923000000003",
  "email": "rider@demo.local",
  "address": "Lahore",
  "cnic": "35202-7654321-9"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "full_name": "Bilal Rider",
    "phone": "+923000000003",
    "email": "rider@demo.local",
    "address": "Lahore",
    "status": "PENDING",
    "rejection_reason": "",
    "requested_documents": "",
    "submitted_at": "2026-12-15T10:39:24.225916+05:00",
    "documents": [
      {
        "id": 3,
        "doc_type": "PHOTO",
        "content_type": "image/png",
        "is_current": true,
        "created_at": "2026-12-15T10:39:24.237653+05:00"
      },
      "..."
    ],
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 4,
        "reason": "",
        "created_at": "2026-12-15T10:39:24.245523+05:00"
      }
    ]
  }
}
```

## Admin starts the review

```http
POST /api/v1/admin/rider-applications/1/start-review/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "full_name": "Bilal Rider",
    "phone": "+923000000003",
    "email": "rider@demo.local",
    "address": "Lahore",
    "status": "UNDER_REVIEW",
    "rejection_reason": "",
    "requested_documents": "",
    "submitted_at": "2026-12-15T10:39:24.225916+05:00",
    "documents": [
      {
        "id": 3,
        "doc_type": "PHOTO",
        "content_type": "image/png",
        "is_current": true,
        "created_at": "2026-12-15T10:39:24.237653+05:00"
      },
      "..."
    ],
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 4,
        "reason": "",
        "created_at": "2026-12-15T10:39:24.245523+05:00"
      },
      "..."
    ],
    "rider_id": 4,
    "identity_history": [
      {
        "id": 1,
        "number": "*********3219",
        "status": "PENDING",
        "rejection_reason": "",
        "reviewed_by": null,
        "reviewed_at": null,
        "created_at": "2026-12-15T10:39:24.241661+05:00"
      }
    ],
    "duplicate_warning": false
  }
}
```

## Admin verifies identity

```http
POST /api/v1/admin/rider-applications/1/verify-identity/
```
Request:
```json
{
  "approve": true
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "full_name": "Bilal Rider",
    "phone": "+923000000003",
    "email": "rider@demo.local",
    "address": "Lahore",
    "status": "UNDER_REVIEW",
    "rejection_reason": "",
    "requested_documents": "",
    "submitted_at": "2026-12-15T10:39:24.225916+05:00",
    "documents": [
      {
        "id": 3,
        "doc_type": "PHOTO",
        "content_type": "image/png",
        "is_current": true,
        "created_at": "2026-12-15T10:39:24.237653+05:00"
      },
      "..."
    ],
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 4,
        "reason": "",
        "created_at": "2026-12-15T10:39:24.245523+05:00"
      },
      "..."
    ],
    "rider_id": 4,
    "identity_history": [
      {
        "id": 1,
        "number": "*********3219",
        "status": "VERIFIED",
        "rejection_reason": "",
        "reviewed_by": 1,
        "reviewed_at": "2026-12-15T10:39:24.395875+05:00",
        "created_at": "2026-12-15T10:39:24.241661+05:00"
      }
    ],
    "duplicate_warning": false
  }
}
```

## Admin approves the rider

```http
POST /api/v1/admin/rider-applications/1/approve/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "full_name": "Bilal Rider",
    "phone": "+923000000003",
    "email": "rider@demo.local",
    "address": "Lahore",
    "status": "APPROVED",
    "rejection_reason": "",
    "requested_documents": "",
    "submitted_at": "2026-12-15T10:39:24.225916+05:00",
    "documents": [
      {
        "id": 3,
        "doc_type": "PHOTO",
        "content_type": "image/png",
        "is_current": true,
        "created_at": "2026-12-15T10:39:24.237653+05:00"
      },
      "..."
    ],
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 4,
        "reason": "",
        "created_at": "2026-12-15T10:39:24.245523+05:00"
      },
      "..."
    ],
    "rider_id": 4,
    "identity_history": [
      {
        "id": 1,
        "number": "*********3219",
        "status": "VERIFIED",
        "rejection_reason": "",
        "reviewed_by": 1,
        "reviewed_at": "2026-12-15T10:39:24.395875+05:00",
        "created_at": "2026-12-15T10:39:24.241661+05:00"
      }
    ],
    "duplicate_warning": false
  }
}
```

## Rider goes online

```http
POST /api/v1/rider/availability/
```
Request:
```json
{
  "online": true
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 4,
      "email": "rider@demo.local",
      "phone": "+923000000003",
      "full_name": "Bilal Rider",
      "role": "RIDER",
      "is_active": true,
      "is_email_verified": false,
      "is_phone_verified": false,
      "date_joined": "2026-12-15T10:39:23.812427+05:00"
    },
    "is_approved": true,
    "is_online": true,
    "vehicle_type": "MOTORCYCLE",
    "vehicle_number": ""
  }
}
```

## Add to cart

```http
POST /api/v1/customer/cart/items/
```
Request:
```json
{
  "product": 1,
  "quantity": 2
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 1,
        "product": 1,
        "name": "Zinger Burger",
        "quantity": 2,
        "unit_price": "450.00",
        "line_total": "900.00",
        "problem": null,
        "price_changed": false
      }
    ],
    "subtotal": "900.00",
    "delivery_fee": "150.00",
    "previous_dues": "0.00",
    "total": "1050.00",
    "currency": "PKR",
    "can_checkout": true
  }
}
```

## Place an order (Cash on Delivery)

```http
POST /api/v1/orders/
Idempotency-Key: c9addd61-80fa-4d09-947a-864d5c2f464c
```
Request:
```json
{
  "address_id": 1
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "order_number": "HP-261215-8C91A7F4",
    "status": "PENDING",
    "items": [
      {
        "product": 1,
        "product_name": "Zinger Burger",
        "unit_price": "450.00",
        "quantity": 2,
        "line_total": "900.00"
      }
    ],
    "subtotal": "900.00",
    "delivery_fee": "150.00",
    "previous_dues": "0.00",
    "total": "1050.00",
    "payment_status": "PENDING",
    "recipient_name": "Ali",
    "recipient_phone": "+923000000002",
    "address_text": "12 Canal Road, Lahore",
    "delivery_instructions": "",
    "latitude": "31.520400",
    "longitude": "74.358700",
    "customer_note": "",
    "preparation_minutes": 12,
    "created_at": "2026-12-15T10:39:24.617956+05:00",
    "updated_at": "2026-12-15T10:39:24.617969+05:00",
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "created_at": "2026-12-15T10:39:24.626521+05:00"
      }
    ],
    "delivery_code": "501470",
    "rider": null
  }
}
```

## Manager: confirm

```http
POST /api/v1/staff/orders/HP-261215-8C91A7F4/confirm/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "order_number": "HP-261215-8C91A7F4",
    "status": "CONFIRMED",
    "items": [
      {
        "product": 1,
        "product_name": "Zinger Burger",
        "unit_price": "450.00",
        "quantity": 2,
        "line_total": "900.00"
      }
    ],
    "subtotal": "900.00",
    "delivery_fee": "150.00",
    "previous_dues": "0.00",
    "total": "1050.00",
    "payment_status": "PENDING",
    "recipient_name": "Ali",
    "recipient_phone": "+923000000002",
    "address_text": "12 Canal Road, Lahore",
    "delivery_instructions": "",
    "latitude": "31.520400",
    "longitude": "74.358700",
    "customer_note": "",
    "preparation_minutes": 12,
    "created_at": "2026-12-15T10:39:24.617956+05:00",
    "updated_at": "2026-12-15T10:39:24.705478+05:00",
    "customer": 3,
    "customer_email": "customer@demo.local",
    "delivery_id": null,
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 3,
        "changed_by_email": "customer@demo.local",
        "reason": "",
        "notes": "",
        "created_at": "2026-12-15T10:39:24.626521+05:00"
      },
      "..."
    ]
  }
}
```

## Manager: prepare

```http
POST /api/v1/staff/orders/HP-261215-8C91A7F4/prepare/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "order_number": "HP-261215-8C91A7F4",
    "status": "PREPARING",
    "items": [
      {
        "product": 1,
        "product_name": "Zinger Burger",
        "unit_price": "450.00",
        "quantity": 2,
        "line_total": "900.00"
      }
    ],
    "subtotal": "900.00",
    "delivery_fee": "150.00",
    "previous_dues": "0.00",
    "total": "1050.00",
    "payment_status": "PENDING",
    "recipient_name": "Ali",
    "recipient_phone": "+923000000002",
    "address_text": "12 Canal Road, Lahore",
    "delivery_instructions": "",
    "latitude": "31.520400",
    "longitude": "74.358700",
    "customer_note": "",
    "preparation_minutes": 12,
    "created_at": "2026-12-15T10:39:24.617956+05:00",
    "updated_at": "2026-12-15T10:39:24.852488+05:00",
    "customer": 3,
    "customer_email": "customer@demo.local",
    "delivery_id": null,
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 3,
        "changed_by_email": "customer@demo.local",
        "reason": "",
        "notes": "",
        "created_at": "2026-12-15T10:39:24.626521+05:00"
      },
      "..."
    ]
  }
}
```

## Manager: ready

```http
POST /api/v1/staff/orders/HP-261215-8C91A7F4/ready/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "order_number": "HP-261215-8C91A7F4",
    "status": "READY_FOR_PICKUP",
    "items": [
      {
        "product": 1,
        "product_name": "Zinger Burger",
        "unit_price": "450.00",
        "quantity": 2,
        "line_total": "900.00"
      }
    ],
    "subtotal": "900.00",
    "delivery_fee": "150.00",
    "previous_dues": "0.00",
    "total": "1050.00",
    "payment_status": "PENDING",
    "recipient_name": "Ali",
    "recipient_phone": "+923000000002",
    "address_text": "12 Canal Road, Lahore",
    "delivery_instructions": "",
    "latitude": "31.520400",
    "longitude": "74.358700",
    "customer_note": "",
    "preparation_minutes": 12,
    "created_at": "2026-12-15T10:39:24.617956+05:00",
    "updated_at": "2026-12-15T10:39:24.927656+05:00",
    "customer": 3,
    "customer_email": "customer@demo.local",
    "delivery_id": null,
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 3,
        "changed_by_email": "customer@demo.local",
        "reason": "",
        "notes": "",
        "created_at": "2026-12-15T10:39:24.626521+05:00"
      },
      "..."
    ]
  }
}
```

## Assign a rider

```http
POST /api/v1/staff/orders/HP-261215-8C91A7F4/assign/
```
Request:
```json
{
  "rider_id": 4
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "order_number": "HP-261215-8C91A7F4",
    "status": "RIDER_ASSIGNED",
    "items": [
      {
        "product": 1,
        "product_name": "Zinger Burger",
        "unit_price": "450.00",
        "quantity": 2,
        "line_total": "900.00"
      }
    ],
    "subtotal": "900.00",
    "delivery_fee": "150.00",
    "previous_dues": "0.00",
    "total": "1050.00",
    "payment_status": "PENDING",
    "recipient_name": "Ali",
    "recipient_phone": "+923000000002",
    "address_text": "12 Canal Road, Lahore",
    "delivery_instructions": "",
    "latitude": "31.520400",
    "longitude": "74.358700",
    "customer_note": "",
    "preparation_minutes": 12,
    "created_at": "2026-12-15T10:39:24.617956+05:00",
    "updated_at": "2026-12-15T10:39:25.015251+05:00",
    "customer": 3,
    "customer_email": "customer@demo.local",
    "delivery_id": 1,
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "changed_by": 3,
        "changed_by_email": "customer@demo.local",
        "reason": "",
        "notes": "",
        "created_at": "2026-12-15T10:39:24.626521+05:00"
      },
      "..."
    ]
  }
}
```

## Rider: accept

```http
POST /api/v1/rider/deliveries/1/accept/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "order_status": "RIDER_ASSIGNED",
    "status": "ACCEPTED",
    "amount_to_collect": "1050.00",
    "payment_id": 1,
    "payment_status": "PENDING",
    "customer": {
      "name": "Ali",
      "phone": "+923000000002",
      "address": "12 Canal Road, Lahore",
      "instructions": "",
      "latitude": 31.5204,
      "longitude": 74.3587,
      "navigation_url": "https://www.google.com/maps/dir/?api=1&destination=31.520400,74.358700"
    },
    "assigned_at": "2026-12-15T10:39:25.013921+05:00",
    "accepted_at": "2026-12-15T10:39:25.086548+05:00",
    "picked_up_at": null,
    "on_the_way_at": null,
    "arrived_at": null,
    "delivered_at": null,
    "returned_to_base_at": null,
    "completed_at": null
  }
}
```

## Rider: pick-up

```http
POST /api/v1/rider/deliveries/1/pick-up/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "order_status": "PICKED_UP",
    "status": "PICKED_UP",
    "amount_to_collect": "1050.00",
    "payment_id": 1,
    "payment_status": "PENDING",
    "customer": {
      "name": "Ali",
      "phone": "+923000000002",
      "address": "12 Canal Road, Lahore",
      "instructions": "",
      "latitude": 31.5204,
      "longitude": 74.3587,
      "navigation_url": "https://www.google.com/maps/dir/?api=1&destination=31.520400,74.358700"
    },
    "assigned_at": "2026-12-15T10:39:25.013921+05:00",
    "accepted_at": "2026-12-15T10:39:25.086548+05:00",
    "picked_up_at": "2026-12-15T10:39:25.154074+05:00",
    "on_the_way_at": null,
    "arrived_at": null,
    "delivered_at": null,
    "returned_to_base_at": null,
    "completed_at": null
  }
}
```

## Rider: start

```http
POST /api/v1/rider/deliveries/1/start/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "order_status": "ON_THE_WAY",
    "status": "ON_THE_WAY",
    "amount_to_collect": "1050.00",
    "payment_id": 1,
    "payment_status": "PENDING",
    "customer": {
      "name": "Ali",
      "phone": "+923000000002",
      "address": "12 Canal Road, Lahore",
      "instructions": "",
      "latitude": 31.5204,
      "longitude": 74.3587,
      "navigation_url": "https://www.google.com/maps/dir/?api=1&destination=31.520400,74.358700"
    },
    "assigned_at": "2026-12-15T10:39:25.013921+05:00",
    "accepted_at": "2026-12-15T10:39:25.086548+05:00",
    "picked_up_at": "2026-12-15T10:39:25.154074+05:00",
    "on_the_way_at": "2026-12-15T10:39:25.208729+05:00",
    "arrived_at": null,
    "delivered_at": null,
    "returned_to_base_at": null,
    "completed_at": null
  }
}
```

## Live tracking over WebSocket

```http
WS /ws/tracking/HP-261215-8C91A7F4/
```
Request:
```json
{
  "type": "location",
  "latitude": 31.515,
  "longitude": 74.352,
  "accuracy": 6
}
```
Response `101`:
```json
{
  "type": "location",
  "data": {
    "delivery_id": 1,
    "latitude": 31.515,
    "longitude": 74.352,
    "accuracy": 6.0,
    "recorded_at": "2026-12-15T05:39:25.521956+00:00",
    "is_stale": false,
    "order_number": "HP-261215-8C91A7F4",
    "rider_id": 4
  }
}
```

## Customer polls tracking

```http
GET /api/v1/orders/HP-261215-8C91A7F4/tracking/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "order_number": "HP-261215-8C91A7F4",
    "order_status": "ON_THE_WAY",
    "location": {
      "delivery_id": 1,
      "latitude": 31.515,
      "longitude": 74.352,
      "accuracy": 6.0,
      "recorded_at": "2026-12-15T05:39:25.521956+00:00",
      "is_stale": false
    },
    "eta_seconds": null
  }
}
```

## Complete with the customer's code

```http
POST /api/v1/rider/deliveries/1/complete/
```
Request:
```json
{
  "code": "501470"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "order_status": "DELIVERED",
    "status": "DELIVERED",
    "amount_to_collect": "1050.00",
    "payment_id": 1,
    "payment_status": "PENDING",
    "customer": null,
    "assigned_at": "2026-12-15T10:39:25.013921+05:00",
    "accepted_at": "2026-12-15T10:39:25.086548+05:00",
    "picked_up_at": "2026-12-15T10:39:25.154074+05:00",
    "on_the_way_at": "2026-12-15T10:39:25.208729+05:00",
    "arrived_at": null,
    "delivered_at": "2026-12-15T10:39:25.674309+05:00",
    "returned_to_base_at": null,
    "completed_at": "2026-12-15T10:39:25.674309+05:00"
  }
}
```

## Rider confirms cash

```http
POST /api/v1/payments/1/collect/
```
Request:
```json
{
  "amount": "1050.00"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "method": "CASH_ON_DELIVERY",
    "status": "COLLECTED",
    "amount_due": "1050.00",
    "amount_collected": "1050.00",
    "amount_refunded": "0.00",
    "collected_at": "2026-12-15T10:39:25.786703+05:00",
    "verified_at": null,
    "created_at": "2026-12-15T10:39:24.623322+05:00"
  }
}
```

## Verify the cash

```http
POST /api/v1/payments/1/verify/
```
Request:
```json
{
  "amount_received": "1050.00"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "method": "CASH_ON_DELIVERY",
    "status": "VERIFIED",
    "amount_due": "1050.00",
    "amount_collected": "1050.00",
    "amount_refunded": "0.00",
    "collected_at": "2026-12-15T10:39:25.786703+05:00",
    "verified_at": "2026-12-15T10:39:25.851304+05:00",
    "created_at": "2026-12-15T10:39:24.623322+05:00",
    "collected_by": 4,
    "verified_by": 1,
    "history": [
      {
        "previous_status": "",
        "new_status": "PENDING",
        "amount": "1050.00",
        "changed_by": 3,
        "note": "",
        "created_at": "2026-12-15T10:39:24.624944+05:00"
      },
      "..."
    ],
    "adjustments": []
  }
}
```

## Review a delivered item

```http
POST /api/v1/reviews/
```
Request:
```json
{
  "order_number": "HP-261215-8C91A7F4",
  "product": 1,
  "rating": 5
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "product": 1,
    "customer_name": "Ali",
    "rating": 5,
    "comment": "",
    "created_at": "2026-12-15T10:39:25.899984+05:00"
  }
}
```

## Complaint

```http
POST /api/v1/complaints/
```
Request:
```json
{
  "category": "LATE_DELIVERY",
  "description": "Arrived late",
  "order_number": "HP-261215-8C91A7F4"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "customer": 3,
    "category": "LATE_DELIVERY",
    "description": "Arrived late",
    "status": "OPEN",
    "resolution_notes": "",
    "resolved_at": null,
    "created_at": "2026-12-15T10:39:25.941299+05:00",
    "updated_at": "2026-12-15T10:39:25.941316+05:00",
    "attachments": [],
    "messages": []
  }
}
```

## Resolve the complaint

```http
POST /api/v1/complaints/1/status/
```
Request:
```json
{
  "status": "RESOLVED",
  "resolution_notes": "Apologised"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "HP-261215-8C91A7F4",
    "customer": 3,
    "category": "LATE_DELIVERY",
    "description": "Arrived late",
    "status": "RESOLVED",
    "assigned_manager_id": null,
    "resolution_notes": "Apologised",
    "resolved_at": "2026-12-15T10:39:26.017884+05:00",
    "created_at": "2026-12-15T10:39:25.941299+05:00",
    "updated_at": "2026-12-15T10:39:26.017974+05:00",
    "attachments": [],
    "messages": [],
    "history": [
      {
        "previous_status": "",
        "new_status": "OPEN",
        "note": "",
        "created_at": "2026-12-15T10:39:25.943153+05:00"
      },
      "..."
    ]
  }
}
```

## Rider arrives

```http
POST /api/v1/rider/deliveries/2/arrive/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 2,
    "order_number": "HP-261215-0D1837E6",
    "order_status": "ON_THE_WAY",
    "status": "ON_THE_WAY",
    "amount_to_collect": "1050.00",
    "payment_id": 2,
    "payment_status": "PENDING",
    "customer": {
      "name": "Ali",
      "phone": "+923000000002",
      "address": "12 Canal Road, Lahore",
      "instructions": "",
      "latitude": 31.5204,
      "longitude": 74.3587,
      "navigation_url": "https://www.google.com/maps/dir/?api=1&destination=31.520400,74.358700"
    },
    "assigned_at": "2026-12-15T10:39:26.475255+05:00",
    "accepted_at": "2026-12-15T10:39:26.554463+05:00",
    "picked_up_at": "2026-12-15T10:39:26.619941+05:00",
    "on_the_way_at": "2026-12-15T10:39:26.672119+05:00",
    "arrived_at": "2026-12-15T10:39:26.720868+05:00",
    "delivered_at": null,
    "returned_to_base_at": null,
    "completed_at": null
  }
}
```

## Log a contact attempt

```http
POST /api/v1/rider/deliveries/2/contact-attempts/
```
Request:
```json
{
  "method": "CALL",
  "outcome": "NO_ANSWER"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "method": "CALL",
    "outcome": "NO_ANSWER",
    "note": "",
    "rider": 1,
    "created_at": "2026-12-15T10:39:26.784316+05:00"
  }
}
```

## Log a contact attempt

```http
POST /api/v1/rider/deliveries/2/contact-attempts/
```
Request:
```json
{
  "method": "CALL",
  "outcome": "NO_ANSWER"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 2,
    "method": "CALL",
    "outcome": "NO_ANSWER",
    "note": "",
    "rider": 1,
    "created_at": "2026-12-15T10:39:26.832139+05:00"
  }
}
```

## Report a failed delivery

```http
POST /api/v1/rider/deliveries/2/fail/
```
Request:
```json
{
  "reason": "CUSTOMER_UNAVAILABLE"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "delivery": 2,
    "order_number": "HP-261215-0D1837E6",
    "rider": 1,
    "customer": 3,
    "reported_by": 4,
    "reason": "CUSTOMER_UNAVAILABLE",
    "notes": "",
    "decision": "PENDING",
    "decision_notes": "",
    "decided_by": null,
    "decided_at": null,
    "return_confirmed_by": null,
    "return_confirmed_at": null,
    "food_condition": "",
    "disposition": "",
    "final_resolution": "",
    "created_at": "2026-12-15T10:39:26.886932+05:00"
  }
}
```

## Manager orders the return

```http
POST /api/v1/staff/deliveries/2/decide/
```
Request:
```json
{
  "decision": "RETURN"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 2,
    "order_number": "HP-261215-0D1837E6",
    "order_status": "RETURNING_TO_RESTAURANT",
    "status": "RETURNING",
    "rider_id": 4,
    "rider_name": "Bilal Rider",
    "contact_attempts": [
      {
        "id": 1,
        "method": "CALL",
        "outcome": "NO_ANSWER",
        "note": "",
        "rider": 1,
        "created_at": "2026-12-15T10:39:26.784316+05:00"
      },
      "..."
    ],
    "failure_reports": [
      {
        "id": 1,
        "delivery": 2,
        "order_number": "HP-261215-0D1837E6",
        "rider": 1,
        "customer": 3,
        "reported_by": 4,
        "reason": "CUSTOMER_UNAVAILABLE",
        "notes": "",
        "decision": "RETURN",
        "decision_notes": "",
        "decided_by": 2,
        "decided_at": "2026-12-15T10:39:26.953419+05:00",
        "return_confirmed_by": null,
        "return_confirmed_at": null,
        "food_condition": "",
        "disposition": "",
        "final_resolution": "",
        "created_at": "2026-12-15T10:39:26.886932+05:00"
      }
    ],
    "assignments": [
      {
        "rider": 1,
        "assigned_by": 2,
        "status": "ACCEPTED",
        "response_reason": "",
        "created_at": "2026-12-15T10:39:26.474251+05:00",
        "responded_at": "2026-12-15T10:39:26.553312+05:00"
      }
    ],
    "assigned_at": "2026-12-15T10:39:26.475255+05:00",
    "accepted_at": "2026-12-15T10:39:26.554463+05:00",
    "picked_up_at": "2026-12-15T10:39:26.619941+05:00",
    "on_the_way_at": "2026-12-15T10:39:26.672119+05:00",
    "arrived_at": "2026-12-15T10:39:26.720868+05:00",
    "delivered_at": null,
    "returned_to_base_at": null,
    "completed_at": null
  }
}
```

## Rider is back

```http
POST /api/v1/rider/deliveries/2/returned/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 2,
    "order_number": "HP-261215-0D1837E6",
    "order_status": "RETURNING_TO_RESTAURANT",
    "status": "RETURNING",
    "amount_to_collect": "1050.00",
    "payment_id": 2,
    "payment_status": "PENDING",
    "customer": {
      "name": "Ali",
      "phone": "+923000000002",
      "address": "12 Canal Road, Lahore",
      "instructions": "",
      "latitude": 31.5204,
      "longitude": 74.3587,
      "navigation_url": "https://www.google.com/maps/dir/?api=1&destination=31.520400,74.358700"
    },
    "assigned_at": "2026-12-15T10:39:26.475255+05:00",
    "accepted_at": "2026-12-15T10:39:26.554463+05:00",
    "picked_up_at": "2026-12-15T10:39:26.619941+05:00",
    "on_the_way_at": "2026-12-15T10:39:26.672119+05:00",
    "arrived_at": "2026-12-15T10:39:26.720868+05:00",
    "delivered_at": null,
    "returned_to_base_at": "2026-12-15T10:39:27.024247+05:00",
    "completed_at": null
  }
}
```

## Restaurant confirms the return

```http
POST /api/v1/staff/deliveries/2/confirm-return/
```
Request:
```json
{
  "food_condition": "SPOILED",
  "disposition": "DISCARD",
  "resolution": "Food discarded"
}
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "id": 2,
    "order_number": "HP-261215-0D1837E6",
    "order_status": "RETURNED_TO_RESTAURANT",
    "status": "RETURNED",
    "rider_id": 4,
    "rider_name": "Bilal Rider",
    "contact_attempts": [
      {
        "id": 1,
        "method": "CALL",
        "outcome": "NO_ANSWER",
        "note": "",
        "rider": 1,
        "created_at": "2026-12-15T10:39:26.784316+05:00"
      },
      "..."
    ],
    "failure_reports": [
      {
        "id": 1,
        "delivery": 2,
        "order_number": "HP-261215-0D1837E6",
        "rider": 1,
        "customer": 3,
        "reported_by": 4,
        "reason": "CUSTOMER_UNAVAILABLE",
        "notes": "",
        "decision": "RETURN",
        "decision_notes": "",
        "decided_by": 2,
        "decided_at": "2026-12-15T10:39:26.953419+05:00",
        "return_confirmed_by": 2,
        "return_confirmed_at": "2026-12-15T10:39:27.087362+05:00",
        "food_condition": "SPOILED",
        "disposition": "DISCARD",
        "final_resolution": "Food discarded",
        "created_at": "2026-12-15T10:39:26.886932+05:00"
      }
    ],
    "assignments": [
      {
        "rider": 1,
        "assigned_by": 2,
        "status": "ACCEPTED",
        "response_reason": "",
        "created_at": "2026-12-15T10:39:26.474251+05:00",
        "responded_at": "2026-12-15T10:39:26.553312+05:00"
      }
    ],
    "assigned_at": "2026-12-15T10:39:26.475255+05:00",
    "accepted_at": "2026-12-15T10:39:26.554463+05:00",
    "picked_up_at": "2026-12-15T10:39:26.619941+05:00",
    "on_the_way_at": "2026-12-15T10:39:26.672119+05:00",
    "arrived_at": "2026-12-15T10:39:26.720868+05:00",
    "delivered_at": null,
    "returned_to_base_at": "2026-12-15T10:39:27.024247+05:00",
    "completed_at": "2026-12-15T10:39:27.087362+05:00"
  }
}
```

## Publish an announcement

```http
POST /api/v1/announcements/
```
Request:
```json
{
  "title": "Eid hours",
  "body": "Open till 2am",
  "audience": "ALL"
}
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "Eid hours",
    "body": "Open till 2am",
    "audience": "ALL",
    "publish_at": "2026-12-15T10:39:27.156647+05:00",
    "expires_at": null,
    "is_active": true,
    "created_by": 1,
    "created_at": "2026-12-15T10:39:27.156942+05:00"
  }
}
```

## Read notifications

```http
GET /api/v1/notifications/?page_size=1
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "count": 19,
    "next": "http://127.0.0.1:8000/api/v1/notifications/?page=2&page_size=1",
    "previous": null,
    "results": [
      {
        "id": 37,
        "title": "Eid hours",
        "message": "Open till 2am",
        "notification_type": "ANNOUNCEMENT",
        "data": {
          "announcement_id": 1
        },
        "is_read": false,
        "read_at": null,
        "created_at": "2026-12-15T10:39:27.164346+05:00"
      }
    ]
  }
}
```

## Admin summary report

```http
GET /api/v1/reports/summary/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "total_users": 4,
    "customers": 1,
    "managers": 1,
    "riders": 1,
    "admins": 1,
    "total_orders": 2,
    "orders_by_status": {
      "RETURNED_TO_RESTAURANT": 1,
      "DELIVERED": 1
    },
    "delivered_sales": 1050.0
  }
}
```

## Payment reconciliation

```http
GET /api/v1/reports/reconciliation/
```
Response `200`:
```json
{
  "success": true,
  "data": {
    "by_status": [
      {
        "status": "VERIFIED",
        "count": 1,
        "due": 1050.0,
        "collected": 1050.0,
        "refunded": 0.0
      },
      "..."
    ],
    "awaiting_collection": 0,
    "awaiting_verification": 0,
    "cash_with_riders": []
  }
}
```

## Error example: empty cart

```http
POST /api/v1/orders/
Idempotency-Key: e651128f-4526-4f1d-8754-4ed29675bb05
```
Request:
```json
{
  "address_id": 1
}
```
Response `400`:
```json
{
  "success": false,
  "error": {
    "code": "empty_cart",
    "message": "Your cart is empty.",
    "details": null
  }
}
```

## Error example: wrong role

```http
GET /api/v1/staff/orders/
```
Response `403`:
```json
{
  "success": false,
  "error": {
    "code": "permission_denied",
    "message": "This action requires the 'manage_orders' permission.",
    "details": null
  }
}
```
