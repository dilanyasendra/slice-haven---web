# Slice Haven – Cake Slice Box Website

A multi-page static website for **Slice Haven**, a pre-order cake slice bakery in Kalutara, Sri Lanka. Customers pick 4 cake slices, choose a delivery date and time, and confirm their order via WhatsApp.

> **Live Demo:** https://dilanyasendra.github.io/slice-haven---web/

On GitHub Pages the site is static only: orders go out on WhatsApp and are not saved. The admin panel and order database need the Node server described below.

---

## Features

- **Build-your-own box** – choose any 4 slices from 23 flavours
- **Flavour categories** – Velvet, Classic, Cream, Swiss Rolls and Eggless options
- **Two price tiers** – Standard slices (LKR 480) and Premium slices (LKR 650)
- **Pre-order flow** – delivery at least 2 days ahead with Morning / Afternoon / Evening slots. After the daily cut-off, the earliest date moves forward one more day.
- **WhatsApp order confirmation** – no complicated checkout needed
- **Delivery areas page** – Kalutara South & North, Nagoda, Katukurunda, Waskaduwa, Payagala, Wadduwa, Dodangoda, Maggona and Beruwala
- **Responsive design** – works on mobile, tablet and desktop
- **SEO-friendly** – page titles and meta descriptions on each page

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (no frameworks, no build step)
- Optional Node.js 22+ server (`server.js`, built-in `node:sqlite`) for admin and stored orders

## Project Structure

```
slice-haven/
├── index.html
├── build-box.html
├── flavours.html
├── how-it-works.html
├── delivery-areas.html
├── gallery.html
├── about.html
├── contact.html
├── faq.html
├── privacy.html
├── terms.html
├── admin.html            # Needs the Node server
├── server.js             # Orders API, config API, admin auth
├── css/
│   └── styles.css
├── js/
│   ├── config.js         # Site settings (WhatsApp number, prices, etc.)
│   ├── app.js            # Shared header, footer, box cart
│   ├── pages.js          # Home highlights, delivery areas, FAQ, gallery
│   ├── flavours.js
│   ├── box-builder.js    # 4-step order flow and WhatsApp message
│   └── admin.js
├── assets/
│   ├── cakes/            # Flavour photos (WebP)
│   └── images/           # Hero, gallery, logo
└── docs/                 # Internal notes (not served)
```

## Running

**Static only (e.g. GitHub Pages):** open `index.html` or serve the folder. Customers order via WhatsApp. Admin panel and order database are not available.

**With admin panel and order database (Node 22+):**

```bash
ADMIN_PASSWORD="choose-a-strong-password" node server.js
```

Site: http://localhost:3000 · Admin: http://localhost:3000/admin.html
Orders are stored in `data/slice-haven.db` (never commit this folder).

On Windows PowerShell:

```powershell
$env:ADMIN_PASSWORD="choose-a-strong-password"; node server.js
```

## Customisation

- **Contact details, prices and settings:** edit `js/config.js`. WhatsApp number, display phone, Facebook URL and email are still placeholders marked `TODO(owner)`.
- **Flavours:** update `js/config.js` (or the admin panel when the Node server is running).
- **Reviews:** the public homepage does not show reviews. Add real ones later through the admin panel if you want them on the site again.
- **Images:** flavour photos live in `assets/cakes/`; hero and gallery photos live in `assets/images/`.

## Deployment (GitHub Pages)

1. Push the project to GitHub.
2. Go to **Settings → Pages**.
3. Under **Source**, select the `main` branch and the `/ (root)` folder.
4. Save. Your site will be live at `https://dilanyasendra.github.io/slice-haven/`.

GitHub Pages cannot run `server.js`. Orders are WhatsApp messages only, and `admin.html` cannot log in or list orders there. Host with Node 22+ if you need the admin panel and the order database.

## Future Improvements

- Online payment option
- Order tracking
- Real customer reviews
- Sinhala language version

## Author

**Dilan Yasendra** – Kalutara, Sri Lanka
GitHub: [@dilanyasendra](https://github.com/dilanyasendra)

## License

This project is for the Slice Haven business. All rights reserved. _(Change this to MIT or another licence if you want to make it open source.)_
