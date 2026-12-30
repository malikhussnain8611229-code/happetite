# Happetite

This project contains the React storefront and role dashboards in `frontend/` and the Django, PostgreSQL and Redis backend in `happetite/`.

## Run locally with the included settings

Use Node.js 24 and Python 3.12 or 3.13. On Windows, the launcher can select an installed supported version when the default is Python 3.14. Keep your existing local PostgreSQL installation running. The local setup script creates or updates `happetite/.env` for the `happetite` database and login on port 5432 and Redis on port 6379. Enter your password on your computer when prompted.

### 1. Set the PostgreSQL application password

In pgAdmin, connect to your existing server. The server's display name can stay as it is. Select the built-in `postgres` database and open **Query Tool** while connected as the administrator who created the application role. Run once:

```sql
ALTER ROLE happetite WITH PASSWORD 'YOUR_LOCAL_PASSWORD';
```

Replace `YOUR_LOCAL_PASSWORD` with the password you want the application to use. This changes the `happetite` application login only. Your server administrator keeps their existing password. Refresh **Databases** and confirm `happetite` is listed. If you ran the database creation twice, an “already exists” error means there is already a database with that name. Keep it and skip creation. If it is missing, run `CREATE DATABASE happetite OWNER happetite;` once by itself.

### 2. Start Redis

The launcher uses the Redis connection configured in `happetite/.env` if it responds. If you need the included Redis service, open [Docker Desktop](https://www.docker.com/products/docker-desktop/) and the launcher starts it automatically. Docker Engine with the Compose plugin also works.

### 3. Start Happetite from VS Code

1. Open the extracted **happetite-integrated** folder in VS Code.
2. Choose **Terminal → Run Task → Run Happetite**. A fresh database gets a 27-dish sample menu. If you already have an older or custom catalog and want to add the sample dishes, choose **Run Happetite with Sample Menu**.
3. If prompted for the local password, enter the one you set for the PostgreSQL application login. If your previous setup already has a working `happetite/.env`, you can copy it into the new copy before running the task.
4. Wait for the terminal to say **Happetite is ready**. The first run creates a virtual environment, installs dependencies, and applies migrations. Later runs reuse the dependencies and apply only pending migrations.

The terminal equivalent, from the extracted folder, is `py start_happetite.py` on Windows or `python3 start_happetite.py` on macOS and Linux. Add `--sample-menu` to load the optional menu. The sample menu is stored in PostgreSQL. Running it again leaves existing products and inventory counts intact.

Press **Ctrl+C** in the launcher terminal to stop Django and React. PostgreSQL and Redis stay running. To stop the local Redis container, run `docker compose -f compose.redis.yml stop` from `happetite/`.

If your default Python is a different version, run `py -3.12 start_happetite.py` or `py -3.13 start_happetite.py` on Windows. On macOS or Linux, use the corresponding `python3.12` or `python3.13` command.

Open http://localhost:3000. Vite forwards API, media, and WebSocket traffic to Django. Keep the browser on one hostname to retain session cookies. Use `VITE_BACKEND_ORIGIN` and `VITE_BACKEND_WS_ORIGIN` in the Vite process environment if Django listens elsewhere.

Create the owner account once from the `happetite/` folder with `.\.venv\Scripts\python.exe manage.py createsuperuser` in PowerShell or `.venv/bin/python manage.py createsuperuser` on macOS and Linux. Use the owner account to add your own menu and inventory. All roles use the same **Sign in** page. Customer signup is available from that page. The public **Rider Apply** tab offers rider signup while positions are open. In the admin dashboard, open **Managers → Add manager** or **Users → Add rider**. Create the account with the staff member’s email and share their initial password privately. They can change it from their profile. Admins can set the number of public openings under **Rider applications**. Managers with the Assign riders permission can set the same number under **Rider hiring**. Set it to zero to close applications. Riders sign in and submit their application from the rider dashboard. Admins review the documents and approve riders. Each public approval fills one position. Admin-provisioned riders use the same document review workflow. The development backend writes email and SMS verification messages to the server console.

### Find your database and admin account

In pgAdmin, expand **Servers → your server → Databases → happetite → Schemas → public → Tables**. Right-click `products_product` to inspect the catalog or `accounts_user` to find an owner email. In **Query Tool** for the `happetite` database, you can list the admin accounts with:

```sql
SELECT email, is_superuser, is_active
FROM public.accounts_user
WHERE role = 'ADMIN';
```

Use the email you entered when you created the admin. Account passwords are hashed. If you forgot yours, open PowerShell in the inner `happetite` folder and run:

```powershell
.\.venv\Scripts\python.exe manage.py changepassword "YOUR_ADMIN_EMAIL"
```

If there are no admin rows, use `createsuperuser` instead. The local PostgreSQL login and your Happetite sign-in are separate accounts.

## Storefront and menu settings

- In **Manager → Products**, open **Storefront details** to set a dish’s featured status, Urdu name and description, spice level, serving size, ingredients, verified allergens, and side or drink pairing. Upload an actual photo of your dish in the product form. Featured dishes appear under **House favorites**, and a featured dish photo can appear in the homepage hero. The package includes illustrative sample photos. Use your own kitchen photos for a public menu.
- Translate category names under **Categories**. Customers can switch between English and Urdu in the navigation. Urdu uses a right-to-left layout. Menu entries without translations use the original text. Staff dashboards and some account and support copy are in English.
- Use **Admin → Restaurant** to configure opening hours, delivery fee, kitchen coordinates, radius, and order availability. Guests can check a pin before adding dishes. The displayed hours are informational. The accepting-orders setting controls checkout availability.
- On a phone, tap a dish for the quick preview. Add items and adjust quantities from the menu. Use **Order again** on a delivered order to review today’s prices, see skipped or limited quantities, and add the available dishes to the existing cart. The regular checkout still applies.

## Connected workflows

Customer checkout uses a saved delivery address, current catalog prices, and a per-attempt idempotency key. Staff confirm and prepare orders, then assign online riders. Riders accept, pick up, share GPS, message the customer, complete with the customer's delivery code, and record cash in Delivery history. Managers can verify collections and decide whether a failed delivery should be retried or returned.

Each dashboard has a **More actions** page for additional API-backed tasks, including identity review and downloads, account administration, notifications, audit records, product restoration, payment refunds, and charge waivers. Customers can access it from their profile. These forms reuse Django's schema and permission checks. The standard pages handle the everyday workflows. Some less common forms ask for a record ID, which can be found via the related list action.

The restaurant profile stores its description and displayed hours. The separate accepting-orders switch controls checkout availability. Reports can be downloaded as JSON. Payment collection remains Cash on Delivery.

The original demo data is available when `VITE_DEMO_MODE=true` is set, independently of the live backend.

The local sample menu uses illustrative photos. Chicken Karahi uses [Chicken Karahi in Pakistan by Kskhh](https://commons.wikimedia.org/wiki/File:Chicken_Karahi_in_Pakistan.jpg), resized and converted to WebP under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The other bundled sample dish photos are from Unsplash. The Urdu font is Noto Naskh Arabic, distributed under the SIL Open Font License included in `frontend/src/assets`. The storefront uses a locally bundled biryani photograph from [Unsplash](https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8). A restaurant cover image configured by the owner takes precedence.

## Use Happetite as an app

Happetite works directly in a browser and can also be installed as a Progressive Web App. Open Happetite and select **More → Install Happetite**. On Android, use Chrome's **Install** or **Add to Home screen** option. On iPhone or iPad, use Safari's **Share → Add to Home Screen**. On a laptop, use Chrome or Edge's install command, or Safari's **File → Add to Dock** on supported macOS versions.

For local installation tests, open `http://localhost:3000` on the same computer running Happetite. For other users and phones, deploy the application on a public HTTPS address. The installed app and the website use the same accounts and orders. Menu availability, ordering, and live tracking require internet. The offline screen only offers a retry and never stores API responses.

To release through Google Play, use the Android project and [release instructions](android/README.md). A public HTTPS domain, a signed Android App Bundle and a Play Console account are required.

## Build and deploy

```sh
cd frontend
npm run build
```

Deploy `frontend/dist/` as the site root and route `/api/`, `/ws/`, `/health/`, and `/media/` as illustrated in `happetite/deploy/nginx.conf`. The latter serves only public media. Set the Django host, frontend origin and URL, production secrets, verification providers, and scheduled jobs using `happetite/docs/SETUP.md`.

To refresh API documentation and workflow metadata after an API change, run from `happetite/`:

```sh
python scripts/generate_api_docs.py
python scripts/generate_ui_actions.py
```

## Checkout map and demo deliveries

At checkout or in saved addresses, choose **Add address**. Tap the map to drop the delivery pin, drag it to the entrance, or use **Use my location** and allow browser location access. Save the pin together with the recipient and street address. If CARTO tiles fail, the map switches to OpenStreetMap. If both providers are unavailable, use device location or enter latitude and longitude from a maps app. The address and landmark are saved separately from the pin. If your browser denies GPS on a local network address, use the pin or manual coordinates. Browsers normally need HTTPS or localhost for device location.

To enable delivery-area checks, open **Admin → Restaurant** and set the kitchen latitude, longitude and delivery radius in kilometers. The radius measures straight-line distance. Leave it blank to keep the existing unrestricted delivery area. The backend enforces the area on checkout.

If the connection drops while you place an order, return to checkout in the same tab and select **Check order and retry safely**. It reuses the existing attempt, including when the cart is already empty because the original order succeeded. Order tracking shows the latest known status and can be refreshed manually. Managers with Assign riders permission can see application counts under Rider hiring, and administrators review identities and approve applications.

Local development defaults to allowing orders before email verification. If you copied an older `happetite/.env` that explicitly sets `REQUIRE_VERIFIED_EMAIL_TO_ORDER=true`, change it to `REQUIRE_VERIFIED_EMAIL_TO_ORDER=false` and restart. Account signup and verification links still work. Production defaults to requiring verified email. Checkout still follows its separate phone verification setting.

After creating your local admin, run **Terminal → Run Task → Run Happetite with Demo Rider**. This opt-in task loads the sample menu, creates five orders with a sample customer, and starts the app. Sign in with `rider-demo@happetite.test` and `RiderDemo!79-Saffron` on your local copy.

- **Assignments** has a pending offer and a delivery on the way.
- **Delivery history** has a completed delivery, one withdrawn by the admin, and one returned to the restaurant.
- **Earnings** shows the demo delivery earnings. The completed order has verified cash collection.

The demo uses the actual checkout and delivery workflows. It adds sample records to the configured local database, consumes sample stock, and preserves the restaurant's configured limit for active jobs. Running the task again leaves the demo orders in their current states.


## Before a public launch

Use the deployment guide in `happetite/docs/SETUP.md` to configure HTTPS, hosts, verification providers and the production processes. Add an external monitor for `/health/` and a separate authenticated smoke check for checkout and tracking. The liveness endpoint only confirms Django is responding. Send Django and proxy errors to your hosting provider’s log or alert service.

Schedule PostgreSQL backups with your host and include both public and private media in access-controlled storage. Test a restore into a separate database before relying on the backup. In pgAdmin, use **Backup** on the Happetite database and select the **Custom** format for a portable archive.

Before launch, repeat the order flow in Safari on an iPhone and Chrome on Android, with location permission allowed and denied. Confirm the manager can assign the order, the rider can share location and complete it with the customer’s six-digit code, and the customer still sees the Delivered status after reloading.

## Change the site design

Sign in and open **Appearance** in the Admin or Manager dashboard. Select the customer storefront or a dashboard, pick one of the 29 designs, and open its preview. Choose **Publish design** to make the selection live for that area. Each area stores its own design. Managers can publish storefront and manager designs. Admins can publish designs for all three areas. **Current blue design** restores the previous appearance for the selected area.

The storefront designs adapt the concept artwork to the live product catalog. Menu cards use the current products, prices, stock levels and photos. Dashboard versions use the same visual style and navigation pattern for orders, products, reports and the other staff tools. Side-panel designs close when you choose a link, click outside, press Escape or leave the panel idle. Published designs appear on the next visit or within about a minute on an open page.

When upgrading an existing installation, keep the existing database and `happetite/.env`. The **Run Happetite** task applies the appearance migration automatically. For a manual deployment, run `python manage.py migrate` before serving the updated frontend.
