# Slice Haven — Admin Panel Specification (`spect.md`)

## 1. Overview & Recommendation
Adding an **Admin Panel** to Slice Haven is a strong next step because all menu items, prices, delivery areas, ordering rules, FAQs, and customer reviews are already centralized in `js/config.js` (`window.SLICE_HAVEN_CONFIG`).

However, because Slice Haven is currently a **static HTML/CSS/JS website** (no server or database yet):
- **Phase 1 (Static Admin Studio — No Backend)**: Can visually edit `SLICE_HAVEN_CONFIG` (flavours, prices, delivery fees, FAQs, business hours) and **export/download an updated `js/config.js`** file to upload to your host. It *cannot* securely store real customer orders or protect a login without a backend.
- **Phase 2 (Live Admin Panel — With Backend, Recommended)**: Adds authentication, a real database (e.g., Supabase or Firebase), live order tracking, daily bake capacity limits, and direct menu updates without re-uploading files.

---

## 2. Target Users & Access
- **Owner / Head Baker**: Full access to orders, menu pricing, delivery zones, business settings, and content.
- **Authentication (Phase 2)**: Email/password or magic-link login; public visitors must never be able to access or modify admin data.

---

## 3. Core Admin Modules

### 3.1 Dashboard (Home)
- **Today's Summary Cards**:
  - Total pre-orders for today & upcoming 3 days
  - Total slices to bake (grouped by flavour, e.g., `Red Velvet × 12`, `Chocolate Moist × 8`)
  - Pending WhatsApp confirmations
  - Estimated daily revenue (`LKR`)
- **Quick Actions**: Mark orders confirmed, pause/unpause a flavour, or update daily cut-off status.

### 3.2 Pre-Order & Bake Queue Manager (Phase 2)
- **Order List & Filters**: Filter by delivery date, time slot (`Morning`, `Afternoon`, `Evening`), delivery zone (`Core`, `Nearby`, `Extended`), and status.
- **Order Status Pipeline**:
  1. `New / Pending Confirmation`
  2. `Confirmed`
  3. `Baking`
  4. `Out for Delivery`
  5. `Delivered` / `Cancelled`
- **Order Detail Drawer**:
  - Customer name, phone, delivery area, address, payment method (`Cash on Delivery` / `Bank Transfer`), and chosen 4 slices.
  - One-click **"Message on WhatsApp"** button with pre-filled status update (e.g., *"Hi [Name], your Slice Haven box is out for delivery!"*).
- **Daily Bake Summary**: Printable/mobile-friendly checklist of total slices needed per flavour for a selected date.

### 3.3 Flavour & Menu Manager
Maps directly to `SLICE_HAVEN_CONFIG.flavours` and `categories`:
- **Add / Edit / Delete Flavour**:
  - Name, category (`Velvet`, `Sponge`, `Cream`, `Classic`, `Eggless`, `Swiss Roll`, `Premium`)
  - Description & allergens (`Dairy`, `Eggs`, `Gluten`, `Nuts`, etc.)
  - Price (`LKR`) & tier (`Standard` / `Premium`)
  - Tags (`Popular`, `New`, `Eggless`, `Premium`) & `popular` homepage toggle
  - Swatch color & image upload/path (`assets/cakes n/...`)
- **In-Stock / Sold-Out Toggle**: Temporarily hide or mark a flavour as sold out without deleting it.

### 3.4 Delivery Zones & Ordering Rules
Maps directly to `SLICE_HAVEN_CONFIG.ordering` and `deliveryAreas`:
- **Box Rules**:
  - `slicesPerBox` (default `4`)
  - `allowDuplicateFlavours` (`true` / `false`)
  - `minNoticeDays` (default `2`) & daily `cutoffTime` (default `6:00 PM`)
- **Time Slots**: Edit slot labels and time windows (`Morning`, `Afternoon`, `Evening`).
- **Delivery Areas**: Add/remove towns, update delivery fee (`LKR`), zone (`Core`, `Nearby`, `Extended`), and available time slots.

### 3.5 Site Content & Reviews
- **Reviews Manager**: Add, edit, or hide customer testimonials shown on `index.html`.
- **FAQ Manager**: Add, edit, or reorder Q&A items shown on `faq.html`.
- **Business Info**: Update WhatsApp number, display phone, email, Facebook URL, and order hours.

---

## 4. Technical Architecture Options

### Option A — Phase 1: Static Config Studio (`admin.html`)
- **How it works**: A standalone `admin.html` + `js/admin.js` that reads `window.SLICE_HAVEN_CONFIG`, provides clean forms/tables for all sections above, and includes:
  - **Live Preview** (saves draft to `localStorage` so you can preview changes on the site locally)
  - **Download `config.js`** button (generates a clean, formatted `js/config.js` file ready to replace the existing one)
- **Pros**: Zero hosting cost, works offline/locally, zero backend setup.
- **Cons**: No shared database for customer orders; requires replacing `js/config.js` to publish changes.

### Option B — Phase 2: Full Live Backend (Supabase / Firebase)
- **How it works**:
  - **Database Tables**: `orders`, `flavours`, `delivery_areas`, `settings`, `reviews`, `faqs`.
  - **Auth**: Protected `/admin` route with owner login.
  - **Storage**: Cloud image bucket for uploading new cake photos directly from phone/desktop.
  - **Public Site Integration**: `build-box.html` saves pre-orders to the database *before* opening WhatsApp, so every order appears in the Admin Panel automatically.
- **Pros**: Real-time order tracking, instant menu/price updates from any device, secure login.
- **Cons**: Requires hosting + free-tier backend setup (e.g., Supabase).

---

## 5. UI & UX Requirements
- **Consistent Branding**: Match Slice Haven's cream, espresso (`#231B12`), and gold (`#C89B3C`) luxury aesthetic with clean high-contrast tables and status badges.
- **Mobile-First**: Bakers often check orders on a phone in the kitchen — all tables, status buttons, and bake-count summaries must work smoothly on mobile screens (`360px+`).
- **Safe Editing**: Confirmation prompts before deleting flavours or cancelling orders, plus form validation for prices, phone numbers, and required fields.

---

## 6. Recommended Build Roadmap
1. **Step 1 (Quick Win)**: Build **Phase 1 (`admin.html`)** to visually manage `config.js` (flavours, prices, delivery areas, FAQs, business info) and export updated `config.js`.
2. **Step 2 (Live Orders)**: Connect **Supabase** (Auth + Postgres + Storage) to capture Box Builder orders and manage the daily bake queue from `admin.html`.
3. **Step 3 (Polish)**: Add printable daily bake sheets, revenue charts, and automated WhatsApp status message templates.
