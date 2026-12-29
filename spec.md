# Slice Haven — 4-Slice & 6-Slice Cake Box Specification (`spec.md`)

## 1. Goal
Add a **6-Slice Cake Box** option alongside the existing **4-Slice Cake Box**, allowing customers to choose their preferred box size (`4 slices` or `6 slices`) when building and ordering their custom cake box.

---

## 2. User Experience Flow
1. **Box Size Choice (`build-box.html` / `js/box-builder.js`)**:
   - At the top of **Step 1 (Pick Your Slices)**, display two clear selectable cards/buttons:
     - **4-Slice Box** *(Classic — Ideal for 2–4 people)*
     - **6-Slice Box** *(Celebration — Ideal for 4–6+ people)*
   - Selecting a box size updates the slot grid dynamically to **4 slots** or **6 slots**.
   - **Switching Sizes Safely**:
     - Switching from `4` → `6`: Keeps all currently selected slices and adds 2 empty slots.
     - Switching from `6` → `4`: If more than 4 slices are already selected, either trim to the first 4 slices with a toast notice or prompt the user before trimming.
2. **Dynamic Box Count & Badges (`js/app.js`)**:
   - Persist the chosen box size in `localStorage` (e.g., `sliceHavenBoxSizeV1`, defaulting to `4`).
   - Header badge (`[data-box-count]`) and sticky mini bar (`#sh-mini-box-bar`) dynamically show `0/4` .. `4/4` or `0/6` .. `6/6`.
   - Adding slices from `index.html`, `flavours.html`, or the product detail modal respects the active box size (`4` or `6`).
3. **Order Summary & WhatsApp Message (`js/box-builder.js`)**:
   - Step 4 summary and the generated WhatsApp message clearly state the chosen box size (e.g., `*Box Size:* 6-Slice Box` and list Slices 1–6).

---

## 3. Configuration & Backend Changes

### 3.1 Configuration (`js/config.js`)
- Under `ordering`:
  - Keep `slicesPerBox: 4` as the default.
  - Add `boxSizes: [4, 6]` (or `boxOptions` with `{ size: 4, label: "4-Slice Box", note: "Great for sharing or gifting" }` and `{ size: 6, label: "6-Slice Box", note: "Extra slices for family & parties" }`).

### 3.2 Backend Validation (`server.js`)
- Update `POST /api/orders`:
  - Accept `boxSize` (or validate `flavours.length` against `cfg.ordering.boxSizes`, e.g., `4` or `6`, instead of rejecting anything other than `4`).
  - Recalculate `subtotal` from all 4 or 6 selected slices + `deliveryFee` = `total`.
  - Store the full `cleanSlices` array (length 4 or 6) in `orders.slices_json`.

### 3.3 Admin Panel (`js/admin.js`)
- **Orders tab**: Already displays all slices from `slices_json` and will show `(4 slices)` or `(6 slices)` badge per order.
- **Delivery & Rules tab**: Allow toggling/editing available box sizes (`4, 6`) and default box size.

---

## 4. Website Copy Updates (HTML Pages)
Update hardcoded `"4-slice"` wording where appropriate to reflect both **4-slice and 6-slice** boxes across:
- `index.html` (Hero & "How It Works" / Box Highlights)
- `build-box.html` (Page title & subtitle)
- `how-it-works.html`
- `faq.html` & `js/config.js` (`faqs` & `subTagline`)
- `about.html` & `terms.html`

---

## 5. Verification Plan (After Approval)
1. Run `node --check` on all modified JS files.
2. Test switching between **4-Slice Box** and **6-Slice Box** in `build-box.html` (including `0/4` vs `0/6` badge updates).
3. Test `POST /api/orders` on `server.js` with both a 4-slice order and a 6-slice order to confirm SQLite saves both cleanly.
