# Helous Hobby Store

A full-stack store for sports cards and trading card games: landing page with banner slideshow, shop with filters and search, cart, checkout and an admin panel.

**Stack:** Node.js + Express · MongoDB (Mongoose) · bcrypt + JWT (httpOnly cookie) · Stripe Checkout (test mode is free) · plain HTML/CSS/JS frontend.

## Features
- **Landing page:** 5-banner hero slideshow, "Popular Hockey Hobby Boxes", "Popular Pokémon Boxes", Sports Cards and Trading Cards category tiles.
- **Catalog:** all 344 products from the current store with the same CAD prices. Products priced $0 show as "Coming soon" and can't be bought.
- **Auth:** register / sign in with email + password. Passwords hashed with bcrypt, sessions in an httpOnly, SameSite=strict JWT cookie, rate-limited login.
- **Authorization:** `customer` and `admin` roles. Every `/api/admin/*` route is checked on the server, and the role is read fresh from the database on each request.
- **Cart and checkout:** cart saved in the browser. Prices and stock are re-checked on the server at checkout. Free shipping on $199+, otherwise $15 flat. Stock goes down once payment is confirmed.
- **Payments:** Stripe Checkout when `STRIPE_SECRET_KEY` is set. Without a key, a clearly-labelled demo mode completes orders without charging anything.
- **Admin panel (`/admin`):** dashboard stats; add, edit and delete products; inline stock editing; bulk show, hide, delete, set stock, discount %, remove discount and change category; order status (paid → shipped → delivered / cancelled); promote users to admin.

## Run it

```bash
npm install
cp .env.example .env        # then edit JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
```

**Option A: quick try, nothing to install** (temporary in-memory database, resets on restart):
```bash
npm run dev:memory
```

**Option B: real MongoDB** (Docker, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster; put its URI in `MONGODB_URI`):
```bash
docker compose up -d        # local MongoDB on port 27017
npm run seed                # loads all products + creates the admin account
npm start
```

Open http://localhost:3000 and sign in with your `ADMIN_EMAIL` / `ADMIN_PASSWORD` to reach `/admin`.

## Stripe (test mode, free)
1. Create a free Stripe account and copy the **test** secret key (`sk_test_…`) into `STRIPE_SECRET_KEY`.
2. Pay with test card `4242 4242 4242 4242`, any future date and any CVC.
3. Optional webhook (makes confirmation reliable even if the customer closes the tab):
   `stripe listen --forward-to localhost:3000/api/webhooks/stripe`, then put the `whsec_…` value in `STRIPE_WEBHOOK_SECRET`.

## Project layout
```
src/            server: app.js, routes/, models/, middleware/auth.js, payments.js, seed.js
public/         frontend pages (index, shop, product, cart, login, register, account, admin, success)
data/products.json   product catalog used by the seed script
```

## Notes
- Product images currently load from the existing Shopify CDN. Replace the URLs in the admin panel if you move off Shopify.
- Stock was not public on the old store, so in-stock items start at 10 units and sold-out items at 0. Set the real numbers in the admin panel.
- Before going live: set `NODE_ENV=production` (secure cookies), serve over HTTPS, use live Stripe keys, and set `PUBLIC_URL`.
