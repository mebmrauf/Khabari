# Khabari

Khabari helps Bangladeshi households plan the week's meals on a budget, turns the plan into a priced *bazar* (grocery) list, and gets it delivered by trusted neighbourhood shops nearby. Shops get a digital storefront, an order inbox, their own riders and a digital *baki khata* (credit ledger).

| App | Path | Stack | Dev URL |
| --- | --- | --- | --- |
| API | `backend/` | Express, MongoDB (Mongoose), Socket.io, Zod, Groq (AI), Cloudinary (images), Resend (email), SSLCommerz (payments) | http://localhost:5005 |
| Customer, shop and rider site | `frontend/` | Next.js 16, React 19, Tailwind 4, TanStack Query, Leaflet | http://localhost:3000 |
| Admin panel | `admin/` | Next.js 16, React 19, Tailwind 3, TanStack Query | http://localhost:5174 |

## Prerequisites

- Node.js 20.19.0 or newer
- MongoDB (local `mongod` or MongoDB Atlas). Shop search uses a geospatial index, which Mongoose creates on start.
- [Resend](https://resend.com) account with a verified domain, for verification and order emails (optional in development: codes are printed in the API console)
- [SSLCommerz](https://developer.sslcommerz.com/registration/) sandbox or live store, for online payments (optional: without it, only cash on delivery is offered)
- [Cloudinary](https://cloudinary.com) account for product, recipe and shop photos (optional)
- [Groq](https://console.groq.com/keys) API key for the AI meal planner (optional)

## Setup

```bash
# 1. Install dependencies for all three apps
npm run install:all

# 2. Create the environment files, then fill them in
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp admin/.env.example admin/.env

# 3. (Optional) Seed the default grocery categories
npm run seed:categories

# 4. Start the API, customer site and admin panel together
npm run dev
```

At minimum `backend/.env` needs `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Every variable is documented in the `.env.example` files.

### Redis (rate limits, email queue, live updates)

Not needed for local development. Set `REDIS_URL` before running **more than one API server**: without it each server keeps its own rate-limit counts, sends emails inside the request, and only delivers live updates to users connected to that same server.

With Redis:

- Rate limits are shared by all servers and survive deploys.
- Emails go through a queue (BullMQ): requests don't wait for the email provider, failed sends are retried 6 times over about 5 minutes, and sending is paced to `EMAIL_RATE_PER_SECOND` across all servers.
- Socket.io messages (new orders, rider location) reach users on any server. Clients connect with WebSocket only, so the load balancer needs no sticky sessions.

If Redis goes down, the API keeps working: rate limits let requests through, emails are sent directly, and live updates still reach users on the same server.

**Local:**

```bash
brew install redis
brew services start redis
redis-cli ping                       # PONG
```

Then set `REDIS_URL=redis://localhost:6379` in `backend/.env` and restart the API.

**Production:** use a managed Redis in the same region as the API (for example Singapore for Bangladesh):

| Option | Notes |
| --- | --- |
| Render Key Value / Railway Redis | Simplest if the API is hosted there; private network, fixed monthly price |
| Redis Cloud (fixed plan) or AWS ElastiCache | Good at large scale |
| Upstash | Free tier is fine for testing, but it bills per command and BullMQ polls Redis constantly, so a fixed-price plan is cheaper in production |

Whichever you choose: set the eviction policy to **`noeviction`** (BullMQ requires it), use the TLS URL (`rediss://`), and keep it on a private network if the host offers one.

To send emails from a separate process (scale sending apart from the API), set `RUN_WORKERS=false` on the API servers and run `npm run worker --prefix backend`.

### Email

Emails are sent through Resend's HTTPS API (not SMTP), so they work on hosts that block SMTP ports. Set `RESEND_API_KEY` (a "sending access" key is enough) and `EMAIL_FROM` using your verified domain.

### Online payments (SSLCommerz)

Set `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD` and keep `SSLCOMMERZ_IS_LIVE=false` for the sandbox. `BACKEND_URL` must be reachable by SSLCommerz in production (it calls `/api/payment/ipn`), and `FRONTEND_URL` is where customers return after paying. Every payment is checked with SSLCommerz's validation API before an order is marked paid.

At checkout customers pick **bKash**, **Nagad** (each opens that wallet directly) or **Card or other** (the full SSLCommerz page). A failed or cancelled payment is only recorded when SSLCommerz confirms it.

Refunds (for rejected or cancelled orders that were paid online, items a shop couldn't supply, or a customer who paid twice) are listed in the admin panel. **Process refund** sends them through the SSLCommerz refund API; once SSLCommerz accepts one the order shows **Refund Processing**, and a background check (every 30 minutes) marks it **Refunded** when the bank completes it, or puts it back as owed if the bank cancels it. Ask SSLCommerz to enable the refund API on your live store.

### Push notifications (free)

Order updates also arrive as phone or desktop notifications while Khabari is closed. Run `npm run push:keys --prefix backend` once and put the two keys in `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`; customers then see "Get updates on this device" in the notification bell. Keep the keys: new ones stop every existing device. On iPhone it works once the site is added to the Home Screen.

### Admin two-step login

Optional: run `npm run admin:2fa --prefix backend`, put the secret in `ADMIN_TOTP_SECRET` and add it to an authenticator app. Admin login then also asks for the 6-digit code.

## Roles

| Role | How to get it | What they can do |
| --- | --- | --- |
| **Customer** | Sign up with email (verified by a 6-digit code). Phone number and address are optional and editable on the profile. | Browse shops near them, order (cash or online), plan meals, get bazar lists, share recipes, post bounties, rate shops, see their *baki* with shops |
| **Shopkeeper** | A verified customer applies at **/partner** (shop details, map pin, NID, optional trade licence, photos). The admin approves it in **Shops & Applications**. | Set prices for catalogue products, accept or reject orders (or accept without missing items), assign riders or deliver themselves, collect riders' cash, track sales, keep a *baki khata* |
| **Rider** | Invited by a shopkeeper by email; accepts the invitation from their profile. Riders deliver for one shop. | See assigned deliveries, update status, share live location, see cash to hand over |
| **Admin** | The single account in `ADMIN_EMAIL` / `ADMIN_PASSWORD` (a bcrypt hash in production) | Review shop applications, suspend shops and users, manage the catalogue and categories, moderate recipes, search and export orders (CSV), process refunds, decide complaints, read contact messages. Every admin change is recorded in the **Activity log**. |

The customer, shopkeeper, rider and admin screens can be switched between English and Bangla with the language button. The choice is saved in the browser and a `khabari_lang` cookie so the initial page, metadata and install description use the same language. API clients may send `Accept-Language: bn` for Bangla messages. Signed-in users’ language is also saved for later emails. Product and recipe translations are optional fields; contributed content keeps its original text when no translation is supplied.

## How the main flows work

- **One shop per order.** Customers set a delivery location (map pin on their profile, or a guest location). They only see shops whose delivery radius covers them and that are open. Prices come from that shop's inventory; the server recalculates every total.
- **Catalogue.** The admin manages one product catalogue (with Bangla names and aliases such as *chal* for rice). Shops pick the products they sell and set their own price per unit and stock.
- **Meal plan → bazar list → order.** Recipe ingredients are matched to catalogue products (by link or by name/alias), amounts are added up in each product's unit, and nearby shops are compared by how much of the list they stock and what it costs. "Order from this shop" fills the cart.
- **Order lifecycle.** Pending → Accepted (optionally without unavailable items, which lowers the total) → Preparing → Out for Delivery → Delivered. Customers can cancel while Pending or Accepted. Online orders reach the shop only after payment succeeds.
- **Out of stock and weighed items.** At checkout the customer picks what happens to a missing item: *call me*, *replace with similar* or *remove it*, for the whole order or per item, and can ask for a photo before packing (the shop sends up to 3). While accepting or packing, the shop can tick an item as missing, enter the real weight of anything sold by kg/g/l/ml (within ±10% of the order), or replace it with another in-stock product in the same unit. A replacement never costs more than the original would have, and an order paid online never costs more than was paid; if it costs less, the difference is added to the refund due.
- **Delivery code.** Each order gets a 4-digit code that only the customer sees (on the order and in the "on the way" notification). Whoever delivers enters it to mark the order delivered; five wrong codes lock the order until the admin closes it.
- **Shop trust signals.** Shops show "Usually ~35 min" (median of their last 30 deliveries, from the 5th) and a **Verified** badge the admin sets after visiting. A price change stays visible to customers for 30 days ("Was ৳110 until 22 Oct").
- **Problems after delivery.** For 24 hours after delivery the customer can *Report a problem* (missing, damaged, wrong item, poor quality) with a note and photo; cash-on-delivery customers give a bKash/Nagad number for the refund. The shop sees it on its Orders tab and can agree a refund straight away or reply; anything it doesn't settle goes to **Complaints** in the admin panel, which also shows each shop's reply times and late replies over 90 days. An agreed refund is added to the order's refund due and sent from Orders (through SSLCommerz for online payments, by hand to the given number for cash orders).
- **Shop payouts.** Every delivered order adds a line to the shop's account with Khabari: online orders credit the shop its items and delivery fee (Khabari collected the money); cash orders debit the service fee the shop kept; complaint refunds come off the shop's balance. Shops see their balance and statement on the **Cash** tab; the admin **Shop payouts** page lists who is owed what and records each bKash/bank payment with its reference.
- **Order again and ordering for someone else.** A finished order can be refilled into the cart in one tap (today's prices and stock apply). From the location button, a customer can add a place for someone else (e.g. "Ammu's house"); shops near that place are shown, checkout remembers the receiver's name and phone, and the order card has a button to send the delivery code to them on WhatsApp.
- **Language.** Shopkeepers and riders get Bangla until they choose a language themselves.
- **Reward points.** 50 points per approved recipe (once per recipe), 5 points for delivered orders of ৳1000 or more. Points can pay for up to 20% of an order's items (`POINT_VALUE_BDT` each) and are returned if the order is cancelled or rejected. Bounty rewards are held from the requester's balance until a submission is accepted.
- **Live updates.** The browser opens an authenticated Socket.io connection. Notifications, new-order alerts for shops and the rider's live location only reach the people they belong to.

## Brand

The logo (a smiling bazar bag with a leaf) is drawn once in `shared/brand.mjs` and used by both apps. After changing it, run `npm run icons --prefix frontend` to regenerate the app icons and favicons.

## Checks

```bash
npm run lint      # lint the frontend and admin apps
npm run build     # production builds of the frontend and admin apps
npm run test:backend  # backend integration tests (clears local khabari_test database)
```

## Contributing

Use the [contribution guide](CONTRIBUTING.md) for the branch, commit, pull request, merge, and cleanup workflow. Pull requests to `main` are checked by GitHub Actions.

## API overview

All routes are under `/api`. Authenticated routes expect the login token in a `token` header (or `Authorization: Bearer <token>`). Ordering, posting recipes and bounties, and applying for a shop require a verified email.

| Area | Routes |
| --- | --- |
| Account | `POST /user/register`, `/login`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`; `GET/PUT /user/profile`, `PUT /user/email`, `PUT /user/password`, `GET /user/notifications`, `PUT /user/notifications/read`, `GET /user/khata`, `GET /user/rider-invites` |
| Shops (public) | `GET /stores/nearby?lat&lng`, `GET /stores/:id` |
| Catalogue | `GET /product/list` (`?storeId` for a shop's prices, `?q` search), `GET /product/:id`, `GET /product/:id/offers?lat&lng`; admin: `POST /product/add`, `/update`, `/remove` |
| Categories | `GET /category/list`; admin: `POST /category/add`, `/update`, `/remove` |
| Orders | `GET /order/fees`, `POST /order/place`, `GET /order/my`, `POST /order/cancel` |
| Payments | `POST /payment/init`; SSLCommerz callbacks `POST /payment/success`, `/fail`, `/cancel`, `/ipn` |
| Partner shops | `POST /shopkeeper/apply`, `GET /shopkeeper/application`, `POST /shopkeeper/review` |
| Shop dashboard | `GET/PUT /shopkeeper/store`, `PUT /shopkeeper/inventory`, `PUT/DELETE /shopkeeper/inventory/item`, `POST/DELETE /shopkeeper/riders/invite`, `DELETE /shopkeeper/riders`, `GET /shopkeeper/orders`, `PUT /shopkeeper/orders/accept`, `/reject`, `/assign`, `/status`, `GET /shopkeeper/cash`, `POST /shopkeeper/cash/settle`, `GET /shopkeeper/stats`, `GET /shopkeeper/khata`, `POST /shopkeeper/khata/customer`, `GET /shopkeeper/khata/:customerId`, `POST /shopkeeper/khata/entry` |
| Riders | `POST /rider/accept`, `POST /rider/decline`, `GET /rider/deliveries`, `PUT /rider/status` |
| Recipes | `GET /recipe/feed`, `GET /recipe/:id`, `POST /recipe/upload`, `GET /recipe/mine`, `GET /recipe/saved`, `POST /recipe/:id/like`, `POST /recipe/:id/save` |
| Planner & bazar list | `GET /planner/my-plan`, `POST /planner/create`, `PUT/DELETE /planner/slot`, `POST /cart/generate`, `GET /cart/my-cart`, `PUT /cart/update` |
| AI | `POST /ai/suggest-plan`, `POST /ai/refine-plan`, `POST /ai/suggest-variety` |
| Bounties | `GET /bounty`, `POST /bounty/create`, `/submit`, `/accept`, `/cancel` |
| Mess | `GET /mess`, `POST /mess`, `POST /mess/join`, `POST /mess/leave`, `PUT /mess`, `POST /mess/members`, `PUT /mess/members/:memberId`, `GET /mess/month/:month`, `PUT /mess/meals`, `POST /mess/entries`, `DELETE /mess/entries/:entryId`, `GET /mess/orders`, `POST /mess/orders` |
| Admin | `POST /user/admin` (login); `GET /admin/dashboard`, `/users`, `/recipes`, `/stores` (`?q`, paged), `/orders` (`?q` order id, customer email/phone or shop), `/orders/export` (CSV), `/messages`, `/activity`; `PUT /admin/recipe/status`, `/store`, `/order/status`, `/order/refunded`, `/user/suspend`, `/message/read` |
| Contact | `POST /contact` |

## Deploying

Free setup for testing: the API on **Render** (it keeps live connections and background jobs running), the customer site and admin panel on **Vercel**, MongoDB Atlas and Render Key Value (Redis) as today. Moving to paid plans later is a plan change in each dashboard, nothing in the code.

1. **API on Render.** Dashboard → New → Blueprint → this repository; `render.yaml` creates `khabari-api` in Singapore (the same region as your Key Value). Fill in the values it asks for (MongoDB, Redis internal URL, Cloudinary, Resend, SSLCommerz sandbox, VAPID keys, `ADMIN_EMAIL`). `ADMIN_PASSWORD` must be a bcrypt hash in production: `node -e "console.log(require('bcrypt').hashSync('your-password', 10))"` run inside `backend/`. In MongoDB Atlas → Network Access, allow `0.0.0.0/0` (free Render has no fixed IP).
2. **Customer site on Vercel.** New Project → this repository → Root Directory `frontend` (keep "Include files outside the root directory" on: it reads `shared/`). Environment variable `NEXT_PUBLIC_BACKEND_URL` = the Render URL. Deploy.
3. **Admin panel on Vercel.** Same again with Root Directory `admin` and the same `NEXT_PUBLIC_BACKEND_URL`.
4. **Connect them.** On Render set `CORS_ORIGINS` to both Vercel URLs (comma-separated), `FRONTEND_URL` to the customer site and `BACKEND_URL` to the Render URL, then redeploy. SSLCommerz callbacks and the payment notification (IPN) now reach the API.

The free Render API sleeps after 15 minutes without requests and takes about a minute to wake, so the first request after a quiet spell is slow and timed jobs (refund checks, unpaid-order expiry) pause while it sleeps. Vercel's free Hobby plan is for non-commercial use: move the two sites to Pro before taking real orders.

## Not included yet

- Phone number login and SMS (needs a paid SMS provider)
- Address search by typing (planned with Barikoi); today the customer drops a pin
- VAT receipts (needs the NBR Mushak format)
- Login token in an httpOnly cookie (once the production domains are fixed; a strict script policy limits the risk today)
