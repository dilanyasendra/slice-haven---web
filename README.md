[README (1).md](https://github.com/user-attachments/files/36156472/README.1.md)
# 🍰 Slice Haven – Cake Slice Box Website

A multi-page static website for **Slice Haven**, a pre-order cake slice bakery in Kalutara, Sri Lanka. Customers pick 4 cake slices, choose a delivery date and time, and confirm their order via WhatsApp.

> **Live Demo:** https://dilanyasendra.github.io/slice-haven/

---

## ✨ Features

- **Build-your-own box** – choose any 4 slices from 23 flavours
- **Flavour categories** – Velvet, Classic, Cream, Swiss Rolls and Eggless options
- **Two price tiers** – Standard slices (LKR 480) and Premium slices (LKR 650)
- **Pre-order flow** – delivery at least 2 days ahead with Morning / Afternoon / Evening slots
- **WhatsApp order confirmation** – no complicated checkout needed
- **Delivery areas page** – Kalutara South & North, Nagoda, Katukurunda, Waskaduwa, Payagala, Wadduwa, Dodangoda, Maggona and Beruwala
- **Customer reviews section** – sample testimonials, easy to replace with real ones
- **Responsive design** – works on mobile, tablet and desktop
- **SEO-friendly** – page titles and meta descriptions on each page

## 🧰 Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (no frameworks, no build step)

## 📁 Project Structure

```
slice-haven/
├── index.html            # Home page
├── build-box.html        # Build your 4-slice box
├── flavours.html         # All cake flavours
├── how-it-works.html     # Ordering & pre-order rules
├── delivery-areas.html   # Delivery areas and fees
├── css/
│   └── styles.css        # Site styles
├── js/
│   ├── config.js         # Site settings (WhatsApp number, prices, etc.)
│   ├── app.js            # Shared logic (header, footer)
│   └── pages.js          # Page-specific logic (flavours, reviews)
└── assets/
    └── images/           # Photos (e.g. hero-box.jpg)
```

## 🚀 Getting Started

No installation needed.

1. **Clone the repository**
   ```bash
   git clone https://github.com/dilanyasendra/slice-haven.git
   cd slice-haven
   ```
2. **Open the site**
   - Double-click `index.html`, or
   - Use the **Live Server** extension in VS Code for auto-reload.

## ⚙️ Customisation

- **Contact details, prices and settings:** edit `js/config.js`
- **Flavours and reviews:** update the data used in `js/pages.js` / `js/config.js`
- **Reviews:** the current testimonials are samples – replace them with real customer reviews
- **Images:** replace files inside `assets/images/` (keep the same file names, or update the paths in the HTML)

## 🌐 Deployment (GitHub Pages)

1. Push the project to GitHub.
2. Go to **Settings → Pages**.
3. Under **Source**, select the `main` branch and the `/ (root)` folder.
4. Save. Your site will be live at `https://dilanyasendra.github.io/slice-haven/`.

## 🗺️ Future Improvements

- Online payment option
- Order tracking
- Real customer reviews gallery
- Sinhala language version

## 👤 Author

**Dilan Yasendra** – Kalutara, Sri Lanka
GitHub: [@dilanyasendra](https://github.com/dilanyasendra)

## 📄 License

This project is for the Slice Haven business. All rights reserved. _(Change this to MIT or another licence if you want to make it open source.)_
