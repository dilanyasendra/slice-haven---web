/**
 * Slice Haven — Interactive 4-Step Box Builder & WhatsApp Pre-Order Flow
 */
(function () {
  const CFG = window.SLICE_HAVEN_CONFIG;
  const App = window.SliceHavenApp;

  function escapeHtml(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function initBoxBuilder() {
    const root = document.getElementById("box-builder-app");
    if (!root) return;

    let currentStep = 1;
    let activeCategory = "all";
    let searchQuery = "";
    let orderSubmitted = false;
    let lastWhatsappUrl = "";
    let lastOrderText = "";

    const cust = window.SLICE_HAVEN_CUSTOMER || null;
    const state = {
      deliveryDate: "",
      timeSlot: CFG.ordering.timeSlots[0].id,
      customerName: cust ? cust.fullName : "",
      phone: cust ? cust.phone : "",
      area: cust ? cust.area : "",
      address: cust ? cust.address : "",
      landmark: "",
      paymentMethod: CFG.ordering.paymentMethods[0].id,
      note: ""
    };

  function parseCutoff(str) {
    const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(str || "");
    if (!m) return null;
    let h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === "PM") h += 12;
    return { h, min: Number(m[2]) };
  }

  function getMinDateString() {
    const now = new Date();
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    let days = CFG.ordering.minNoticeDays;
    const c = parseCutoff(CFG.ordering.cutoffTime);
    if (c && (now.getHours() > c.h || (now.getHours() === c.h && now.getMinutes() >= c.min))) days += 1;
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

    function formatDisplayDate(iso) {
      if (!iso) return "Not selected";
      const [y, m, d] = iso.split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString("en-LK", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    }

    function getSelectedAreaObj() {
      return CFG.deliveryAreas.find((a) => a.name === state.area) || null;
    }

    function getSelectedTimeSlotObj() {
      return CFG.ordering.timeSlots.find((t) => t.id === state.timeSlot) || CFG.ordering.timeSlots[0];
    }

    function getSelectedPaymentObj() {
      return CFG.ordering.paymentMethods.find((p) => p.id === state.paymentMethod) || CFG.ordering.paymentMethods[0];
    }

    function isValidSriLankanPhone(raw) {
      const digits = (raw || "").replace(/[\s\-()]/g, "");
      return /^(\+94|0)?7\d{8}$/.test(digits) || /^(\+94|0)\d{9}$/.test(digits);
    }

    function renderSlotsHtml(summary) {
      const slots = [];
      for (let i = 0; i < summary.max; i++) {
        const item = summary.items[i];
        if (item) {
          slots.push(`
            <div class="box-slot is-filled">
              <button type="button" class="box-slot-remove" data-remove-slot="${i}" aria-label="Remove ${item.name}">&times;</button>
              <img class="box-slot-thumb" src="${item.image}" alt="${item.name}">
              <span class="box-slot-name">${item.name}</span>
              <span class="box-slot-price">${App.formatLKR(item.price)}</span>
            </div>
          `);
        } else {
          slots.push(`
            <div class="box-slot">
              <span style="font-size:1.35rem; color:var(--ink-soft);">+</span>
              <span style="font-size:0.82rem; font-weight:600; color:var(--ink-soft);">Slice ${i + 1}</span>
            </div>
          `);
        }
      }
      return slots.join("");
    }

    function buildWhatsappMessage(summary) {
      const areaObj = getSelectedAreaObj();
      const fee = areaObj ? areaObj.fee : 0;
      const total = summary.subtotal + fee;
      const slot = getSelectedTimeSlotObj();
      const payment = getSelectedPaymentObj();

      const sliceCounts = {};
      summary.items.forEach((item) => {
        sliceCounts[item.name] = (sliceCounts[item.name] || 0) + 1;
      });
      const sliceLines = Object.entries(sliceCounts)
        .map(([name, qty]) => `- ${qty}x ${name}`)
        .join("\n");

      return [
        `*NEW PRE-ORDER — ${CFG.business.name.toUpperCase()}*`,
        ``,
        `*Selected ${summary.max}-Slice Box:*`,
        sliceLines,
        ``,
        `*Delivery Schedule:*`,
        `- Date: ${formatDisplayDate(state.deliveryDate)}`,
        `- Time: ${slot.label} (${slot.window})`,
        ``,
        `*Customer Details:*`,
        `- Name: ${state.customerName.trim()}`,
        `- WhatsApp: ${state.phone.trim()}`,
        `- Area: ${state.area}`,
        `- Address: ${state.address.trim()}`,
        state.landmark.trim() ? `- Landmark: ${state.landmark.trim()}` : null,
        `- Payment: ${payment.label}`,
        state.note.trim() ? `- Special Note: ${state.note.trim()}` : null,
        ``,
        `*Order Total:*`,
        `- Box Subtotal: ${App.formatLKR(summary.subtotal)}`,
        `- Delivery (${state.area}): ${App.formatLKR(fee)}`,
        `- *Grand Total: ${App.formatLKR(total)}*`
      ]
        .filter((line) => line !== null)
        .join("\n");
    }

    function validateStep(step, summary) {
      if (step === 1) {
        if (!summary.isComplete) {
          return `Please pick exactly ${summary.max} slices before continuing (${summary.count} of ${summary.max} selected).`;
        }
      }
      if (step === 2) {
        const minDate = getMinDateString();
        if (!state.deliveryDate) return "Please choose a delivery date.";
        if (state.deliveryDate < minDate) {
          return `Pre-orders require at least ${CFG.ordering.minNoticeDays} days' notice. Earliest available date is ${formatDisplayDate(minDate)}.`;
        }
      }
      if (step === 3) {
        if (state.customerName.trim().length < 2) return "Please enter your full name.";
        if (!isValidSriLankanPhone(state.phone)) {
          return "Please enter a valid Sri Lankan WhatsApp number (e.g. 077 123 4567).";
        }
        if (!state.area) return "Please select your Kalutara delivery area.";
        if (state.address.trim().length < 5) return "Please enter your delivery street address.";
      }
      return null;
    }

    function renderStepContent(summary, errorMsg) {
      if (orderSubmitted) {
        return `
          <div class="builder-panel text-center" style="padding: 40px 24px;">
            <div class="step-icon" style="background:var(--accent-sage-soft); color:var(--accent-sage); margin: 0 auto 16px; width:64px; height:64px; font-size:1.8rem;">&#10003;</div>
            <h2>Thanks! Your Pre-Order Is Ready to Confirm</h2>
            <p class="text-muted" style="max-width: 52ch; margin: 0 auto 24px;">
              We've opened WhatsApp with your 4-slice box details. Once you tap Send in WhatsApp, our team in Kalutara will confirm your order shortly!
            </p>
            <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:12px; margin-bottom:24px;">
              <a href="${lastWhatsappUrl}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-lg">
                Open WhatsApp Again
              </a>
              <button type="button" class="btn btn-secondary" id="copy-order-btn">
                Copy Order Message
              </button>
            </div>
            <details style="text-align:left; max-width:520px; margin:0 auto 24px; background:var(--bg-cream); padding:14px 16px; border-radius:12px; border:1px solid var(--border-warm);">
              <summary style="font-weight:700; cursor:pointer;">View Order Summary Text</summary>
              <pre style="white-space:pre-wrap; font-family:inherit; font-size:0.86rem; margin:12px 0 0; color:var(--ink-muted);">${escapeHtml(lastOrderText)}</pre>
            </details>
            <button type="button" class="btn btn-primary" id="start-new-box-btn">Build Another Box</button>
          </div>
        `;
      }

      const errorBanner = errorMsg
        ? `<div class="alert-box alert-box--error" role="alert">${errorMsg}</div>`
        : "";

      if (currentStep === 1) {
        const pct = Math.round((summary.count / summary.max) * 100);
        const filtered = CFG.flavours.filter((f) => {
          const catOk = activeCategory === "all" || f.category === activeCategory;
          const q = searchQuery.trim().toLowerCase();
          const searchOk =
            !q ||
            f.name.toLowerCase().includes(q) ||
            f.categoryLabel.toLowerCase().includes(q) ||
            f.tags.some((t) => t.toLowerCase().includes(q));
          return catOk && searchOk;
        });

        const countsById = {};
        summary.ids.forEach((id) => {
          countsById[id] = (countsById[id] || 0) + 1;
        });

        return `
          <div class="builder-panel">
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
              <div>
                <h2 style="margin-bottom:4px;">Step 1: Pick ${summary.max} Cake Slices</h2>
                <p class="text-muted" style="margin-bottom:0; font-size:0.94rem;">
                  Mix any ${summary.max} flavours—repeats are welcome!
                </p>
              </div>
              <strong style="color:var(--accent-berry);">${summary.count} of ${summary.max} slices selected</strong>
            </div>

            <div class="box-size-switcher" role="group" aria-label="Choose box size">
              ${App.getAllowedBoxSizes()
                .map(
                  (sz) => `
                <button type="button" class="filter-tab ${summary.max === sz ? "is-active" : ""}" data-builder-boxsize="${sz}">
                  ${sz}-Slice Box
                </button>
              `
                )
                .join("")}
            </div>

            <div class="progress-track" aria-hidden="true">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>

            <div class="box-slots-grid ${summary.max === 6 ? "box-slots-grid--6" : ""}">
              ${renderSlotsHtml(summary)}
            </div>

            ${summary.count > 0 ? `<div style="text-align:right; margin-bottom:14px;"><button type="button" class="btn btn-secondary btn-sm" id="clear-box-btn">Clear Box</button></div>` : ""}

            ${errorBanner}

            <input
              type="search"
              class="picker-search"
              id="picker-search-input"
              placeholder="Search flavours (e.g. Red Velvet, Eggless, Biscoff)..."
              value="${searchQuery.replace(/"/g, "&quot;")}"
            >

            <div class="filter-tabs" style="margin-bottom:12px;">
              ${CFG.categories
                .map(
                  (c) => `
                  <button type="button" class="filter-tab ${c.id === activeCategory ? "is-active" : ""}" data-picker-cat="${c.id}">
                    ${c.label}
                  </button>
                `
                )
                .join("")}
            </div>

            <div class="picker-grid">
              ${
                filtered.length
                  ? filtered
                      .map((f) => {
                        const qty = countsById[f.id] || 0;
                        const canAdd =
                          summary.count < summary.max &&
                          (CFG.ordering.allowDuplicateFlavours || qty === 0);
                        return `
                          <div class="picker-item is-clickable" data-view-product="${f.id}" title="Click for ${f.name} details">
                            <img src="${f.image}" alt="${f.name}">
                            <div class="picker-item-info">
                              <h4>${f.name}</h4>
                              <p>${App.formatLKR(f.price)} ${f.tags.length ? "&middot; " + f.tags.join(", ") : ""}</p>
                            </div>
                            <div class="picker-controls">
                              ${
                                qty > 0
                                  ? `<button type="button" class="qty-btn" data-dec-id="${f.id}" aria-label="Remove one ${f.name}">&minus;</button>
                                     <strong style="min-width:18px; text-align:center;">${qty}</strong>`
                                  : ""
                              }
                              <button type="button" class="qty-btn qty-btn--add" data-inc-id="${f.id}" ${canAdd ? "" : "disabled"} aria-label="Add ${f.name}">+</button>
                            </div>
                          </div>
                        `;
                      })
                      .join("")
                  : `<p class="text-muted">No flavours matched your search.</p>`
              }
            </div>

            <div class="step-actions">
              <span></span>
              <button type="button" class="btn btn-primary" id="next-step-btn">
                Continue to Delivery Date &rarr;
              </button>
            </div>
          </div>
        `;
      }

      if (currentStep === 2) {
        const minDate = getMinDateString();
        if (!state.deliveryDate) state.deliveryDate = minDate;
        return `
          <div class="builder-panel">
            <h2>Step 2: Delivery Date &amp; Time</h2>
            <p class="text-muted">We bake fresh for your delivery day. Please allow at least ${CFG.ordering.minNoticeDays} days' notice (orders close daily at ${CFG.ordering.cutoffTime}).</p>

            ${errorBanner}

            <div class="form-grid">
              <div class="field">
                <label for="delivery-date-input">Preferred Delivery Date *</label>
                <input type="date" id="delivery-date-input" min="${minDate}" value="${state.deliveryDate}" required>
                <div class="field-hint">Earliest available date: ${formatDisplayDate(minDate)}</div>
              </div>

              <div class="field">
                <label>Preferred Time Slot *</label>
                <div class="choice-pills">
                  ${CFG.ordering.timeSlots
                    .map(
                      (slot) => `
                        <button type="button" class="choice-pill ${state.timeSlot === slot.id ? "is-selected" : ""}" data-time-slot="${slot.id}">
                          <strong>${slot.label}</strong>
                          <span>${slot.window}</span>
                        </button>
                      `
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div class="step-actions">
              <button type="button" class="btn btn-secondary" id="prev-step-btn">&larr; Back to Slices</button>
              <button type="button" class="btn btn-primary" id="next-step-btn">Continue to Your Details &rarr;</button>
            </div>
          </div>
        `;
      }

      if (currentStep === 3) {
        return `
          <div class="builder-panel">
            <h2>Step 3: Your Delivery Details</h2>
            <p class="text-muted">Currently delivering within Kalutara area only. Your details are only used to send and confirm your WhatsApp order.</p>

            ${errorBanner}

            <div class="form-grid">
              <div class="form-row-2">
                <div class="field">
                  <label for="cust-name">Full Name *</label>
                  <input type="text" id="cust-name" placeholder="e.g. Amaya Perera" value="${escapeHtml(state.customerName)}" required>
                </div>
                <div class="field">
                  <label for="cust-phone">WhatsApp Phone Number *</label>
                  <input type="tel" id="cust-phone" placeholder="e.g. 077 123 4567" value="${escapeHtml(state.phone)}" required>
                </div>
              </div>

              <div class="form-row-2">
                <div class="field">
                  <label for="cust-area">Kalutara Delivery Area *</label>
                  <select id="cust-area" required>
                    <option value="">-- Select your area --</option>
                    ${CFG.deliveryAreas
                      .map(
                        (a) =>
                          `<option value="${a.name}" ${state.area === a.name ? "selected" : ""}>${a.name} (+${App.formatLKR(a.fee)})</option>`
                      )
                      .join("")}
                  </select>
                </div>
                <div class="field">
                  <label for="cust-landmark">Nearest Town / Landmark</label>
                  <input type="text" id="cust-landmark" placeholder="e.g. Near Nagoda Junction" value="${escapeHtml(state.landmark)}">
                </div>
              </div>

              <div class="field">
                <label for="cust-address">Delivery Address *</label>
                <textarea id="cust-address" rows="2" placeholder="House number, street name, lane..." required>${escapeHtml(state.address)}</textarea>
              </div>

              <div class="field">
                <label>Preferred Payment Method</label>
                <div class="choice-pills" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
                  ${CFG.ordering.paymentMethods
                    .map(
                      (p) => `
                        <button type="button" class="choice-pill ${state.paymentMethod === p.id ? "is-selected" : ""}" data-payment="${p.id}">
                          <strong>${p.label}</strong>
                          <span>${p.note}</span>
                        </button>
                      `
                    )
                    .join("")}
                </div>
              </div>

              <div class="field">
                <label for="cust-note">Special Note (Optional)</label>
                <textarea id="cust-note" rows="2" placeholder="e.g. Birthday gift message card, allergen note, or gate call instructions...">${escapeHtml(state.note)}</textarea>
              </div>
            </div>

            <div class="step-actions">
              <button type="button" class="btn btn-secondary" id="prev-step-btn">&larr; Back to Date &amp; Time</button>
              <button type="button" class="btn btn-primary" id="next-step-btn">Review Order &rarr;</button>
            </div>
          </div>
        `;
      }

      // Step 4: Review & Send
      const areaObj = getSelectedAreaObj();
      const fee = areaObj ? areaObj.fee : 0;
      const total = summary.subtotal + fee;
      const slot = getSelectedTimeSlotObj();
      const payment = getSelectedPaymentObj();

      return `
        <div class="builder-panel">
          <h2>Step 4: Review &amp; Send Your Pre-Order</h2>
          <p class="text-muted">Check everything below, then tap the green button to send your pre-order message directly to our WhatsApp.</p>

          <div class="alert-box alert-box--info">
            <strong>Pre-order note:</strong> Sending on WhatsApp does not charge you immediately. Our baker will confirm availability and finalise your order on WhatsApp.
          </div>

          <div class="card" style="background:var(--bg-cream); margin-bottom:16px;">
            <h3 style="font-size:1.1rem;">Your ${summary.max}-Slice Box</h3>
            <ul style="display:grid; gap:6px; margin-bottom:0;">
              ${summary.items.map((item, idx) => `<li><strong>Slot ${idx + 1}:</strong> ${item.name} (${App.formatLKR(item.price)})</li>`).join("")}
            </ul>
          </div>

          <div class="card" style="background:var(--bg-cream); margin-bottom:16px;">
            <h3 style="font-size:1.1rem;">Delivery &amp; Customer Details</h3>
            <p style="margin-bottom:6px;"><strong>Date &amp; Time:</strong> ${formatDisplayDate(state.deliveryDate)} &middot; ${slot.label} (${slot.window})</p>
            <p style="margin-bottom:6px;"><strong>Customer:</strong> ${escapeHtml(state.customerName)} (${escapeHtml(state.phone)})</p>
            <p style="margin-bottom:6px;"><strong>Area &amp; Address:</strong> ${escapeHtml(state.area)} — ${escapeHtml(state.address)}${state.landmark ? ` (Near ${escapeHtml(state.landmark)})` : ""}</p>
            <p style="margin-bottom:${state.note ? "6px" : "0"};"><strong>Payment:</strong> ${escapeHtml(payment.label)}</p>
            ${state.note ? `<p style="margin-bottom:0;"><strong>Note:</strong> ${escapeHtml(state.note)}</p>` : ""}
          </div>

          <div class="card" style="background:var(--bg-blush); border-color:var(--accent-pink-soft);">
            <div class="summary-row"><span>${summary.max}-Slice Box Subtotal</span><span>${App.formatLKR(summary.subtotal)}</span></div>
            <div class="summary-row"><span>Delivery Fee (${state.area})</span><span>${App.formatLKR(fee)}</span></div>
            <div class="summary-row summary-row--total"><span>Estimated Total</span><span>${App.formatLKR(total)}</span></div>
          </div>

          ${
            !window.SLICE_HAVEN_CUSTOMER
              ? `<div class="card mt-2" style="background:#FFF8EC; border-color:var(--gold); text-align:center;">
                  <h3 style="margin-bottom:6px;">Sign In Required to Place Order</h3>
                  <p class="text-muted" style="font-size:0.92rem; margin-bottom:14px;">
                    Please sign in or create an account first. Your 4 selected slices and delivery details are saved!
                  </p>
                  <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:10px;">
                    <button type="button" class="btn btn-secondary" id="prev-step-btn">&larr; Edit Details</button>
                    <a href="account.html?next=build-box.html" class="btn btn-primary btn-lg">Sign In / Register to Order &rarr;</a>
                  </div>
                </div>`
              : `<div class="step-actions" style="flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary" id="prev-step-btn">&larr; Edit Details</button>
                  <button type="button" class="btn btn-whatsapp btn-lg" id="send-whatsapp-btn">
                    Send Order via WhatsApp &rarr;
                  </button>
                </div>`
          }
        </div>
      `;
    }

    function renderSummarySidebar(summary) {
      const areaObj = getSelectedAreaObj();
      const fee = areaObj ? areaObj.fee : null;
      const total = summary.subtotal + (fee || 0);

      return `
        <aside class="summary-card" aria-label="Order summary">
          <h3 style="margin-bottom:12px;">Your Box Summary</h3>
          <p class="text-muted" style="font-size:0.88rem; margin-bottom:14px;">
            ${summary.count} of ${summary.max} slices picked
          </p>
          <div style="display:grid; gap:8px; margin-bottom:14px;">
            ${Array.from({ length: summary.max })
              .map((_, i) => {
                const item = summary.items[i];
                return `
                  <div style="display:flex; justify-content:space-between; font-size:0.88rem; padding:7px 10px; border-radius:8px; background:var(--bg-cream);">
                    <span>${item ? `${i + 1}. ${item.name}` : `${i + 1}. Empty slot`}</span>
                    <strong>${item ? App.formatLKR(item.price) : "—"}</strong>
                  </div>
                `;
              })
              .join("")}
          </div>

          <div class="summary-row">
            <span>Box Subtotal</span>
            <strong>${App.formatLKR(summary.subtotal)}</strong>
          </div>
          <div class="summary-row">
            <span>Delivery ${state.area ? `(${escapeHtml(state.area)})` : ""}</span>
            <strong>${fee !== null ? App.formatLKR(fee) : "Select area"}</strong>
          </div>
          <div class="summary-row summary-row--total">
            <span>Total</span>
            <span>${App.formatLKR(total)}</span>
          </div>

          <div class="field-hint mt-2">
            Pre-order notice: ${CFG.ordering.minNoticeDays} days ahead.<br>
            Standard slice: ${App.formatLKR(CFG.ordering.standardSlicePrice)} &middot; Premium: ${App.formatLKR(CFG.ordering.premiumSlicePrice)}
          </div>
        </aside>
      `;
    }

    function render(errorMsg = null) {
      const summary = App.getBoxSummary();
      const steps = [
        { num: 1, label: "1. Pick 4 Slices" },
        { num: 2, label: "2. Date & Time" },
        { num: 3, label: "3. Your Details" },
        { num: 4, label: "4. Review & Send" }
      ];

      root.innerHTML = `
        <div class="stepper" role="tablist" aria-label="Box ordering steps">
          ${steps
            .map((s) => {
              const cls =
                !orderSubmitted && currentStep === s.num
                  ? "is-active"
                  : currentStep > s.num || orderSubmitted
                  ? "is-done"
                  : "";
              return `
                <button type="button" class="stepper-item ${cls}" data-goto-step="${s.num}">
                  <span class="stepper-num">${currentStep > s.num || orderSubmitted ? "&#10003;" : s.num}</span>
                  <span class="stepper-label">${s.label}</span>
                </button>
              `;
            })
            .join("")}
        </div>

        <div class="builder-layout">
          <div>${renderStepContent(summary, errorMsg)}</div>
          ${renderSummarySidebar(summary)}
        </div>
      `;

      bindStepEvents(summary);
    }

    function captureStepInputs() {
      const d = document.getElementById("delivery-date-input");
      if (d) state.deliveryDate = d.value;

      const name = document.getElementById("cust-name");
      if (name) state.customerName = name.value;

      const phone = document.getElementById("cust-phone");
      if (phone) state.phone = phone.value;

      const area = document.getElementById("cust-area");
      if (area) state.area = area.value;

      const landmark = document.getElementById("cust-landmark");
      if (landmark) state.landmark = landmark.value;

      const addr = document.getElementById("cust-address");
      if (addr) state.address = addr.value;

      const note = document.getElementById("cust-note");
      if (note) state.note = note.value;
    }

    function bindStepEvents(summary) {
      root.querySelectorAll("[data-goto-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (orderSubmitted) return;
          captureStepInputs();
          const target = Number(btn.getAttribute("data-goto-step"));
          if (target < currentStep) {
            currentStep = target;
            render();
            return;
          }
          for (let s = 1; s < target; s++) {
            const err = validateStep(s, App.getBoxSummary());
            if (err) {
              currentStep = s;
              render(err);
              return;
            }
          }
          currentStep = target;
          render();
        });
      });

      root.querySelectorAll("[data-builder-boxsize]").forEach((btn) => {
        btn.addEventListener("click", () => {
          App.setBoxSize(Number(btn.getAttribute("data-builder-boxsize")));
          render();
        });
      });

      root.querySelectorAll("[data-remove-slot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          App.removeSliceAt(Number(btn.getAttribute("data-remove-slot")));
          render();
        });
      });

      const clearBtn = document.getElementById("clear-box-btn");
      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          App.clearBox();
          render();
        });
      }

      const searchInput = document.getElementById("picker-search-input");
      if (searchInput) {
        searchInput.addEventListener("input", (e) => {
          searchQuery = e.target.value;
          const cursor = e.target.selectionStart;
          render();
          const newInput = document.getElementById("picker-search-input");
          if (newInput) {
            newInput.focus();
            newInput.setSelectionRange(cursor, cursor);
          }
        });
      }

      root.querySelectorAll("[data-picker-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCategory = btn.getAttribute("data-picker-cat");
          render();
        });
      });

      root.querySelectorAll("[data-inc-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          App.addSlice(btn.getAttribute("data-inc-id"));
          render();
        });
      });

      root.querySelectorAll("[data-dec-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-dec-id");
          const box = App.getBox();
          const idx = box.lastIndexOf(id);
          if (idx !== -1) App.removeSliceAt(idx);
          render();
        });
      });

      root.querySelectorAll("[data-time-slot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          captureStepInputs();
          state.timeSlot = btn.getAttribute("data-time-slot");
          render();
        });
      });

      root.querySelectorAll("[data-payment]").forEach((btn) => {
        btn.addEventListener("click", () => {
          captureStepInputs();
          state.paymentMethod = btn.getAttribute("data-payment");
          render();
        });
      });

      const areaSelect = document.getElementById("cust-area");
      if (areaSelect) {
        areaSelect.addEventListener("change", () => {
          captureStepInputs();
          render();
        });
      }

      const prevBtn = document.getElementById("prev-step-btn");
      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          captureStepInputs();
          currentStep = Math.max(1, currentStep - 1);
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }

      const nextBtn = document.getElementById("next-step-btn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          captureStepInputs();
          const err = validateStep(currentStep, summary);
          if (err) {
            render(err);
            return;
          }
          currentStep = Math.min(4, currentStep + 1);
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }

      const sendBtn = document.getElementById("send-whatsapp-btn");
      if (sendBtn) {
        sendBtn.addEventListener("click", () => {
          if (!window.SLICE_HAVEN_CUSTOMER) {
            App.showToast("Please sign in first to place your order.");
            window.location.href = "account.html?next=build-box.html";
            return;
          }
          const msg = buildWhatsappMessage(summary);
          const url = App.getWhatsappUrl(msg);
          lastOrderText = msg;
          lastWhatsappUrl = url;

          if (window.location.protocol !== "file:") {
            const areaObj = getSelectedAreaObj();
            const slotObj = getSelectedTimeSlotObj();
            const paymentObj = getSelectedPaymentObj();
            const deliveryFee = areaObj ? areaObj.fee : 0;
            fetch("/api/orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                customerName: state.customerName,
                phone: state.phone,
                area: state.area,
                address: state.address,
                deliveryDate: state.deliveryDate,
                timeSlot: slotObj ? `${slotObj.label} (${slotObj.window})` : state.timeSlot,
                paymentMethod: paymentObj ? paymentObj.label : state.paymentMethod,
                notes: state.note,
                landmark: state.landmark,
                slices: summary.items.map((item) => ({
                  id: item.id,
                  name: item.name,
                  price: item.price
                })),
                subtotal: summary.subtotal,
                deliveryFee,
                total: summary.subtotal + deliveryFee
              })
            }).catch((e) => console.warn("Order not saved to server:", e));
          }

          window.open(url, "_blank", "noopener");
          orderSubmitted = true;
          App.clearBox();
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }

      const copyBtn = document.getElementById("copy-order-btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(lastOrderText);
            App.showToast("Order details copied to clipboard!");
          } catch {
            App.showToast("Please select and copy the summary text below.");
          }
        });
      }

      const newBoxBtn = document.getElementById("start-new-box-btn");
      if (newBoxBtn) {
        newBoxBtn.addEventListener("click", () => {
          orderSubmitted = false;
          currentStep = 1;
          render();
        });
      }
    }

    render();
  }

  document.addEventListener("DOMContentLoaded", initBoxBuilder);
  window.addEventListener("slicehaven:pageload", initBoxBuilder);
})();
