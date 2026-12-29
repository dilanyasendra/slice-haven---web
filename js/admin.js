/**
 * Slice Haven — Owner Admin Studio (Backend + SQLite + Fallback Preview)
 */
(function () {
  const PREVIEW_KEY = "sliceHavenAdminConfigV1";
  const App = window.SliceHavenApp;
  const ORDER_STATUSES = ["Pending", "Confirmed", "Baking", "Out for Delivery", "Delivered", "Cancelled"];

  function cloneConfig(cfg) {
    return JSON.parse(JSON.stringify(cfg));
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function initAdmin() {
    const root = document.getElementById("admin-studio-app");
    const loginView = document.getElementById("admin-login-view");
    if (!root || !loginView) return;

    const loginForm = document.getElementById("admin-login-form");
    const regForm = document.getElementById("admin-register-form");
    const authTabs = document.getElementById("admin-auth-tabs");
    const setupTab = document.getElementById("admin-setup-tab");
    const emailInput = document.getElementById("admin-email-input");
    const passwordInput = document.getElementById("admin-password-input");
    const loginErr = document.getElementById("admin-login-error");
    const logoutBtn = document.getElementById("admin-logout-btn");

    let backendAvailable = false;
    let isAuthenticated = false;
    let needsSetup = false;
    let currentAdmin = null;

    if (window.location.protocol !== "file:") {
      try {
        const res = await fetch("/api/admin/me", { cache: "no-store" });
        if (res.ok) {
          backendAvailable = true;
          const data = await res.json();
          isAuthenticated = Boolean(data.authenticated);
          needsSetup = Boolean(data.needsSetup);
          currentAdmin = data.admin || null;
        }
      } catch (_) {}
    }

    if (backendAvailable && !isAuthenticated) {
      loginView.style.display = "block";
      root.style.display = "none";

      function showAuthTab(tab) {
        loginErr.style.display = "none";
        authTabs?.querySelectorAll("[data-admin-auth-tab]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-admin-auth-tab") === tab);
        });
        if (loginForm) loginForm.style.display = tab === "login" ? "grid" : "none";
        if (regForm) regForm.style.display = tab === "register" ? "grid" : "none";
      }

      if (setupTab) {
        setupTab.style.display = needsSetup ? "inline-flex" : "none";
      }
      showAuthTab(needsSetup ? "register" : "login");

      authTabs?.querySelectorAll("[data-admin-auth-tab]").forEach((b) => {
        b.onclick = () => showAuthTab(b.getAttribute("data-admin-auth-tab"));
      });

      loginForm.onsubmit = async (e) => {
        e.preventDefault();
        loginErr.style.display = "none";
        try {
          const res = await fetch("/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: emailInput ? emailInput.value.trim() : "",
              password: passwordInput.value
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            loginErr.textContent = data.error || "Incorrect email or password.";
            loginErr.style.display = "block";
            return;
          }
          passwordInput.value = "";
          await initAdmin();
        } catch {
          loginErr.textContent = "Unable to reach server.";
          loginErr.style.display = "block";
        }
      };

      if (regForm) {
        regForm.onsubmit = async (e) => {
          e.preventDefault();
          loginErr.style.display = "none";
          try {
            const res = await fetch("/api/admin/register", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: document.getElementById("admin-reg-name").value.trim(),
                email: document.getElementById("admin-reg-email").value.trim(),
                password: document.getElementById("admin-reg-password").value
              })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              loginErr.textContent = data.error || "Could not create admin account.";
              loginErr.style.display = "block";
              return;
            }
            if (App) App.showToast("Admin account created!");
            await initAdmin();
          } catch {
            loginErr.textContent = "Unable to reach server.";
            loginErr.style.display = "block";
          }
        };
      }
      return;
    }

    loginView.style.display = "none";
    root.style.display = "block";
    if (logoutBtn) {
      logoutBtn.style.display = backendAvailable ? "inline-flex" : "none";
      logoutBtn.onclick = async () => {
        await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
        await initAdmin();
      };
    }

    const bodyHost = document.getElementById("admin-panel-body");
    const banner = document.getElementById("admin-status-banner");
    const saveBtn = document.getElementById("admin-save-btn");
    const exportBtn = document.getElementById("admin-export-btn");
    const resetBtn = document.getElementById("admin-reset-btn");

    if (backendAvailable) {
      try {
        const cfgRes = await fetch("/api/config", { cache: "no-store" });
        if (cfgRes.ok) {
          const remoteCfg = await cfgRes.json();
          if (remoteCfg && remoteCfg.business && Array.isArray(remoteCfg.flavours)) {
            Object.assign(window.SLICE_HAVEN_CONFIG, remoteCfg);
          }
        }
      } catch (_) {}
    }

    let draft = cloneConfig(window.SLICE_HAVEN_CONFIG);
    let activeTab = "dashboard";
    let flavourSearch = "";
    let orderStatusFilter = "All";
    let ordersCache = [];
    let hasUnsaved = false;

    if (saveBtn) {
      saveBtn.textContent = backendAvailable ? "Save to Database" : "Save Live Preview";
    }

    async function fetchOrders() {
      if (!backendAvailable) return;
      try {
        const res = await fetch(`/api/admin/orders?status=${encodeURIComponent(orderStatusFilter)}`, {
          cache: "no-store"
        });
        if (res.ok) {
          const data = await res.json();
          ordersCache = data.orders || [];
        }
      } catch (_) {}
    }

    if (backendAvailable) {
      await fetchOrders();
    }

    function updateBanner() {
      const hasPreview = Boolean(localStorage.getItem(PREVIEW_KEY));
      if (!hasUnsaved && (!hasPreview || backendAvailable)) {
        banner.style.display = "none";
        return;
      }
      banner.style.display = "block";
      banner.innerHTML = hasUnsaved
        ? `<strong>Unsaved edits:</strong> Click <em>${backendAvailable ? "Save to Database" : "Save Live Preview"}</em> to apply your changes.`
        : `<strong>Live Preview Active:</strong> Showing browser-saved preview changes.`;
    }

    function markDirty() {
      hasUnsaved = true;
      updateBanner();
    }

    async function saveConfig() {
      if (backendAvailable) {
        try {
          const res = await fetch("/api/admin/config", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(draft)
          });
          if (!res.ok) {
            if (App) App.showToast("Failed to save to database.");
            return;
          }
          localStorage.removeItem(PREVIEW_KEY);
          Object.assign(window.SLICE_HAVEN_CONFIG, cloneConfig(draft));
          hasUnsaved = false;
          updateBanner();
          if (App) App.showToast("Saved to database! All pages updated.");
          return;
        } catch {
          if (App) App.showToast("Server error while saving.");
          return;
        }
      }

      localStorage.setItem(PREVIEW_KEY, JSON.stringify(draft));
      Object.assign(window.SLICE_HAVEN_CONFIG, cloneConfig(draft));
      hasUnsaved = false;
      updateBanner();
      if (App) App.showToast("Live preview saved! Browse any page to see updates.");
    }

    function resetChanges() {
      if (!confirm("Discard unsaved edits and reload from saved config?")) return;
      localStorage.removeItem(PREVIEW_KEY);
      window.location.reload();
    }

    function exportConfigJs() {
      const json = JSON.stringify(draft, null, 2);
      const output = `/**
 * Slice Haven – Easy-to-Update Site Configuration & Menu Data
 * ============================================================
 * Generated by Slice Haven Admin Studio
 */

window.SLICE_HAVEN_CONFIG = ${json};

(function applyAdminPreviewConfig() {
  try {
    const raw = localStorage.getItem("${PREVIEW_KEY}");
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && typeof saved === "object" && saved.business && Array.isArray(saved.flavours)) {
      window.SLICE_HAVEN_CONFIG = saved;
    }
  } catch (_) {}
})();
`;
      const blob = new Blob([output], { type: "application/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "config.js";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (App) App.showToast("Downloaded updated config.js!");
    }

    function renderDashboard() {
      const popularCount = draft.flavours.filter((f) => f.popular).length;
      const premiumCount = draft.flavours.filter((f) => f.tier === "Premium").length;
      const pendingOrders = ordersCache.filter((o) => o.status === "Pending").length;
      const activeOrders = ordersCache.filter((o) => o.status !== "Cancelled" && o.status !== "Delivered").length;

      bodyHost.innerHTML = `
        <div class="admin-stats-grid">
          <div class="card admin-stat-card">
            <span class="text-muted">Active Orders</span>
            <strong>${backendAvailable ? activeOrders : "Local Mode"}</strong>
            <small>${backendAvailable ? `${pendingOrders} pending confirmation` : "Start server.js for live orders"}</small>
          </div>
          <div class="card admin-stat-card">
            <span class="text-muted">Total Flavours</span>
            <strong>${draft.flavours.length}</strong>
            <small>${popularCount} marked Popular &bull; ${premiumCount} Premium</small>
          </div>
          <div class="card admin-stat-card">
            <span class="text-muted">Delivery Zones</span>
            <strong>${draft.deliveryAreas.length}</strong>
            <small>Fees LKR ${Math.min(...draft.deliveryAreas.map((d) => d.fee))} – ${Math.max(...draft.deliveryAreas.map((d) => d.fee))}</small>
          </div>
          <div class="card admin-stat-card">
            <span class="text-muted">Box Rules</span>
            <strong>${draft.ordering.slicesPerBox} Slices</strong>
            <small>${draft.ordering.minNoticeDays} days notice &bull; Cutoff ${escapeHtml(draft.ordering.cutoffTime)}</small>
          </div>
        </div>

        <div class="card mt-3">
          <h3>Quick Actions</h3>
          <p class="text-muted">Jump directly to a section or preview your storefront.</p>
          <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:12px;">
            <button type="button" class="btn btn-primary btn-sm" data-jump-tab="orders">View Orders (${ordersCache.length})</button>
            <button type="button" class="btn btn-secondary btn-sm" data-jump-tab="flavours">Manage Flavours</button>
            <button type="button" class="btn btn-outline btn-sm" data-jump-tab="delivery">Edit Delivery Fees</button>
            <button type="button" class="btn btn-outline btn-sm" data-jump-tab="business">Update WhatsApp / Hours</button>
            <a href="flavours.html" class="btn btn-outline btn-sm">View Storefront Menu &rarr;</a>
          </div>
        </div>
      `;

      bodyHost.querySelectorAll("[data-jump-tab]").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.getAttribute("data-jump-tab")));
      });
    }

    async function renderOrders() {
      if (!backendAvailable) {
        bodyHost.innerHTML = `
          <div class="card">
            <h3>Backend Server Required for Live Orders</h3>
            <p class="text-muted">Run <code>node server.js</code> in <code>g:\\slice haven</code> and open <code>http://localhost:3000/admin.html</code> to store and manage customer orders in SQLite.</p>
          </div>
        `;
        return;
      }

      await fetchOrders();

      // Compute bake queue totals for active orders
      const bakeCounts = {};
      ordersCache
        .filter((o) => o.status !== "Cancelled" && o.status !== "Delivered")
        .forEach((o) => {
          (o.slices || []).forEach((s) => {
            bakeCounts[s.name] = (bakeCounts[s.name] || 0) + 1;
          });
        });
      const bakeList = Object.entries(bakeCounts).sort((a, b) => b[1] - a[1]);

      bodyHost.innerHTML = `
        <div class="card mb-2">
          <div class="admin-item-head" style="margin-bottom:8px;">
            <h3 style="margin:0;">Active Bake Queue (Slices Needed)</h3>
            <button type="button" class="btn btn-outline btn-sm" id="admin-refresh-orders">Refresh</button>
          </div>
          ${
            bakeList.length
              ? `<div style="display:flex; flex-wrap:wrap; gap:8px;">
                  ${bakeList
                    .map(
                      ([name, count]) =>
                        `<span class="badge badge--popular" style="font-size:0.84rem; padding:6px 12px;">${escapeHtml(name)} &times; ${count}</span>`
                    )
                    .join("")}
                </div>`
              : `<p class="text-muted" style="margin:0;">No active slices in the bake queue yet.</p>`
          }
        </div>

        <div class="admin-section-bar">
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${["All", ...ORDER_STATUSES]
              .map(
                (st) =>
                  `<button type="button" class="filter-tab ${orderStatusFilter === st ? "is-active" : ""}" data-order-filter="${escapeHtml(st)}">${escapeHtml(st)}</button>`
              )
              .join("")}
          </div>
        </div>

        <div class="admin-list">
          ${
            ordersCache.length
              ? ordersCache
                  .map(
                    (o) => `
                  <article class="card admin-item-card" data-order-id="${o.id}">
                    <div class="admin-item-head">
                      <div>
                        <strong style="font-size:1.05rem;">${escapeHtml(o.order_code)} &mdash; ${escapeHtml(o.customer_name)}</strong>
                        <span class="badge badge--popular" style="margin-left:6px;">${(o.slices || []).length}-Slice Box</span>
                        <div class="text-muted" style="font-size:0.86rem;">
                          ${escapeHtml(o.phone)} &bull; ${escapeHtml(o.area)} &bull; ${escapeHtml(o.delivery_date)} (${escapeHtml(o.time_slot)})
                        </div>
                      </div>
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <select class="admin-input" style="width:auto;" data-order-status="${o.id}">
                          ${ORDER_STATUSES.map(
                            (st) => `<option value="${st}" ${o.status === st ? "selected" : ""}>${st}</option>`
                          ).join("")}
                        </select>
                        <button type="button" class="btn btn-outline btn-sm" data-delete-order="${o.id}">Delete</button>
                      </div>
                    </div>
                    <p style="margin:0 0 6px; font-size:0.92rem;">
                      <strong>Slices:</strong> ${(o.slices || []).map((s) => escapeHtml(s.name)).join(", ")}
                    </p>
                    <p class="text-muted" style="margin:0 0 8px; font-size:0.86rem;">
                      <strong>Address:</strong> ${escapeHtml(o.address)} &bull; <strong>Payment:</strong> ${escapeHtml(o.payment_method)}
                      ${o.notes ? `&bull; <strong>Notes:</strong> ${escapeHtml(o.notes)}` : ""}
                    </p>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                      <strong>Total: LKR ${Number(o.total).toLocaleString("en-LK")}</strong>
                      <a href="https://wa.me/${String(o.phone).replace(/\D/g, "").replace(/^0/, "94")}?text=${encodeURIComponent(
                        `Hi ${o.customer_name}, update on your Slice Haven order ${o.order_code}: Status is now ${o.status}.`
                      )}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">Message Customer</a>
                    </div>
                  </article>
                `
                  )
                  .join("")
              : `<div class="card"><p class="text-muted" style="margin:0;">No orders found for this filter.</p></div>`
          }
        </div>
      `;

      document.getElementById("admin-refresh-orders")?.addEventListener("click", () => renderOrders());

      bodyHost.querySelectorAll("[data-order-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          orderStatusFilter = btn.getAttribute("data-order-filter");
          renderOrders();
        });
      });

      bodyHost.querySelectorAll("[data-order-status]").forEach((sel) => {
        sel.addEventListener("change", async () => {
          const id = sel.getAttribute("data-order-status");
          const res = await fetch(`/api/admin/orders/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: sel.value })
          });
          if (res.ok) {
            if (App) App.showToast(`Order updated to ${sel.value}`);
            renderOrders();
          }
        });
      });

      bodyHost.querySelectorAll("[data-delete-order]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-delete-order");
          if (!confirm("Delete this order permanently?")) return;
          const res = await fetch(`/api/admin/orders/${id}`, { method: "DELETE" });
          if (res.ok) {
            if (App) App.showToast("Order deleted.");
            renderOrders();
          }
        });
      });
    }

    async function renderCustomers() {
      if (!backendAvailable) {
        bodyHost.innerHTML = `
          <div class="card">
            <h3>Backend Server Required</h3>
            <p class="text-muted">Run <code>node server.js</code> to view registered customers stored in SQLite.</p>
          </div>
        `;
        return;
      }
      try {
        const res = await fetch("/api/admin/customers", { cache: "no-store" });
        const data = res.ok ? await res.json() : { customers: [] };
        const customers = data.customers || [];
        bodyHost.innerHTML = `
          <div class="card mb-2">
            <div class="admin-item-head" style="margin-bottom:0;">
              <h3 style="margin:0;">Registered Customers (${customers.length})</h3>
              <button type="button" class="btn btn-outline btn-sm" id="admin-refresh-customers">Refresh</button>
            </div>
          </div>
          <div class="admin-list">
            ${
              customers.length
                ? customers
                    .map(
                      (c) => `
                  <article class="card admin-item-card">
                    <div class="admin-item-head" style="margin-bottom:6px;">
                      <div>
                        <strong>${escapeHtml(c.full_name)}</strong>
                        <div class="text-muted" style="font-size:0.86rem;">${escapeHtml(c.email)} &bull; ${escapeHtml(c.phone)}</div>
                      </div>
                      <span class="badge badge--popular">${escapeHtml(c.area)}</span>
                    </div>
                    <p class="text-muted" style="margin:0; font-size:0.88rem;"><strong>Address:</strong> ${escapeHtml(c.address)}</p>
                  </article>
                `
                    )
                    .join("")
                : `<div class="card"><p class="text-muted" style="margin:0;">No registered customers yet.</p></div>`
            }
          </div>
        `;
        document.getElementById("admin-refresh-customers")?.addEventListener("click", () => renderCustomers());
      } catch {
        bodyHost.innerHTML = `<div class="card"><p class="text-muted">Failed to load customers.</p></div>`;
      }
    }

    function renderFlavours() {
      const catOptions = draft.categories.filter((c) => c.id !== "all");
      const filtered = draft.flavours.filter((f) => {
        if (!flavourSearch.trim()) return true;
        const q = flavourSearch.toLowerCase();
        return (
          f.name.toLowerCase().includes(q) ||
          f.categoryLabel.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q)
        );
      });

      bodyHost.innerHTML = `
        <div class="admin-section-bar">
          <input type="search" id="admin-flavour-search" class="admin-input" placeholder="Search flavours..." value="${escapeHtml(flavourSearch)}">
          <button type="button" class="btn btn-primary btn-sm" id="admin-add-flavour-btn">+ Add New Flavour</button>
        </div>

        <div class="admin-list">
          ${filtered
            .map((f) => {
              const realIdx = draft.flavours.indexOf(f);
              return `
                <article class="card admin-item-card" data-flavour-idx="${realIdx}">
                  <div class="admin-item-head">
                    <div style="display:flex; align-items:center; gap:12px;">
                      <img src="${escapeHtml(f.image)}" alt="${escapeHtml(f.name)}" class="admin-thumb">
                      <div>
                        <h3 style="margin:0; font-size:1.08rem;">${escapeHtml(f.name)}</h3>
                        <span class="text-muted" style="font-size:0.84rem;">${escapeHtml(f.categoryLabel)} &bull; LKR ${Number(f.price)}</span>
                      </div>
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" data-delete-flavour="${realIdx}">Delete</button>
                  </div>

                  <div class="admin-form-grid">
                    <label>
                      <span>Name</span>
                      <input type="text" class="admin-input" data-f-field="name" value="${escapeHtml(f.name)}">
                    </label>
                    <label>
                      <span>Category</span>
                      <select class="admin-input" data-f-field="category">
                        ${catOptions
                          .map(
                            (c) =>
                              `<option value="${escapeHtml(c.id)}" ${c.id === f.category ? "selected" : ""}>${escapeHtml(c.label)}</option>`
                          )
                          .join("")}
                      </select>
                    </label>
                    <label>
                      <span>Price (LKR)</span>
                      <input type="number" min="0" step="10" class="admin-input" data-f-field="price" value="${Number(f.price)}">
                    </label>
                    <label>
                      <span>Tier</span>
                      <select class="admin-input" data-f-field="tier">
                        <option value="Standard" ${f.tier === "Standard" ? "selected" : ""}>Standard</option>
                        <option value="Premium" ${f.tier === "Premium" ? "selected" : ""}>Premium</option>
                      </select>
                    </label>
                    <label class="admin-span-2">
                      <span>Description</span>
                      <input type="text" class="admin-input" data-f-field="description" value="${escapeHtml(f.description)}">
                    </label>
                    <label>
                      <span>Tags (comma-separated)</span>
                      <input type="text" class="admin-input" data-f-field="tags" value="${escapeHtml((f.tags || []).join(", "))}">
                    </label>
                    <label>
                      <span>Image Path</span>
                      <input type="text" class="admin-input" data-f-field="image" value="${escapeHtml(f.image)}">
                    </label>
                    <label class="admin-checkbox">
                      <input type="checkbox" data-f-field="popular" ${f.popular ? "checked" : ""}>
                      <span>Show in Popular Flavours on Home</span>
                    </label>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `;

      const searchEl = document.getElementById("admin-flavour-search");
      if (searchEl) {
        searchEl.addEventListener("input", (e) => {
          flavourSearch = e.target.value;
          renderFlavours();
          const nextSearch = document.getElementById("admin-flavour-search");
          if (nextSearch) {
            nextSearch.focus();
            nextSearch.setSelectionRange(flavourSearch.length, flavourSearch.length);
          }
        });
      }

      document.getElementById("admin-add-flavour-btn")?.addEventListener("click", () => {
        const nextOrder = draft.flavours.length + 1;
        draft.flavours.unshift({
          id: `custom-flavour-${Date.now()}`,
          name: "New Cake Flavour",
          category: "classic",
          categoryLabel: "Classic Cakes",
          description: "Freshly baked artisan cake slice.",
          price: draft.ordering.standardSlicePrice || 480,
          tier: "Standard",
          tags: ["New"],
          allergens: ["Dairy", "Eggs", "Gluten"],
          image: "assets/cakes n/1_vanilla_cake.png",
          swatch: "#C89B3C",
          popular: false,
          chartOrder: nextOrder
        });
        markDirty();
        renderFlavours();
      });

      bodyHost.querySelectorAll("[data-delete-flavour]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-delete-flavour"));
          const target = draft.flavours[idx];
          if (!target || !confirm(`Delete "${target.name}"?`)) return;
          draft.flavours.splice(idx, 1);
          markDirty();
          renderFlavours();
        });
      });

      bodyHost.querySelectorAll("[data-flavour-idx]").forEach((card) => {
        const idx = Number(card.getAttribute("data-flavour-idx"));
        card.querySelectorAll("[data-f-field]").forEach((input) => {
          const evt = input.type === "checkbox" || input.tagName === "SELECT" ? "change" : "input";
          input.addEventListener(evt, () => {
            const field = input.getAttribute("data-f-field");
            const item = draft.flavours[idx];
            if (!item) return;
            if (field === "price") {
              item.price = Number(input.value) || 0;
            } else if (field === "popular") {
              item.popular = input.checked;
            } else if (field === "tags") {
              item.tags = input.value.split(",").map((s) => s.trim()).filter(Boolean);
            } else if (field === "category") {
              item.category = input.value;
              const cat = draft.categories.find((c) => c.id === input.value);
              if (cat) item.categoryLabel = cat.label;
            } else {
              item[field] = input.value;
            }
            markDirty();
          });
        });
      });
    }

    function renderDelivery() {
      bodyHost.innerHTML = `
        <div class="card mb-2">
          <h3>Ordering Rules</h3>
          <div class="admin-form-grid">
            <label>
              <span>Slices Per Box</span>
              <input type="number" min="1" max="12" class="admin-input" data-ord-field="slicesPerBox" value="${Number(draft.ordering.slicesPerBox)}">
            </label>
            <label>
              <span>Min Pre-Order Notice (Days)</span>
              <input type="number" min="0" max="14" class="admin-input" data-ord-field="minNoticeDays" value="${Number(draft.ordering.minNoticeDays)}">
            </label>
            <label>
              <span>Daily Cut-off Time</span>
              <input type="text" class="admin-input" data-ord-field="cutoffTime" value="${escapeHtml(draft.ordering.cutoffTime)}">
            </label>
            <label>
              <span>Standard Slice Price (LKR)</span>
              <input type="number" min="0" step="10" class="admin-input" data-ord-field="standardSlicePrice" value="${Number(draft.ordering.standardSlicePrice)}">
            </label>
            <label>
              <span>Premium Slice Price (LKR)</span>
              <input type="number" min="0" step="10" class="admin-input" data-ord-field="premiumSlicePrice" value="${Number(draft.ordering.premiumSlicePrice)}">
            </label>
            <label class="admin-checkbox">
              <input type="checkbox" data-ord-field="allowDuplicateFlavours" ${draft.ordering.allowDuplicateFlavours ? "checked" : ""}>
              <span>Allow duplicate flavours in the same box</span>
            </label>
          </div>
        </div>

        <div class="card">
          <div class="admin-item-head">
            <h3 style="margin:0;">Delivery Areas (${draft.deliveryAreas.length})</h3>
            <button type="button" class="btn btn-primary btn-sm" id="admin-add-area-btn">+ Add Area</button>
          </div>
          <div class="admin-list mt-2">
            ${draft.deliveryAreas
              .map(
                (a, idx) => `
              <div class="admin-area-row" data-area-idx="${idx}">
                <input type="text" class="admin-input" data-a-field="name" value="${escapeHtml(a.name)}" placeholder="Town / Area">
                <input type="number" min="0" step="50" class="admin-input" data-a-field="fee" value="${Number(a.fee)}" placeholder="Fee (LKR)">
                <select class="admin-input" data-a-field="zone">
                  <option value="Core" ${a.zone === "Core" ? "selected" : ""}>Core</option>
                  <option value="Nearby" ${a.zone === "Nearby" ? "selected" : ""}>Nearby</option>
                  <option value="Extended" ${a.zone === "Extended" ? "selected" : ""}>Extended</option>
                </select>
                <input type="text" class="admin-input" data-a-field="eta" value="${escapeHtml(a.eta)}" placeholder="Time slots">
                <button type="button" class="btn btn-outline btn-sm" data-delete-area="${idx}">Remove</button>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `;

      bodyHost.querySelectorAll("[data-ord-field]").forEach((input) => {
        const evt = input.type === "checkbox" ? "change" : "input";
        input.addEventListener(evt, () => {
          const field = input.getAttribute("data-ord-field");
          if (input.type === "checkbox") {
            draft.ordering[field] = input.checked;
          } else if (input.type === "number") {
            draft.ordering[field] = Number(input.value) || 0;
          } else {
            draft.ordering[field] = input.value;
          }
          markDirty();
        });
      });

      document.getElementById("admin-add-area-btn")?.addEventListener("click", () => {
        draft.deliveryAreas.push({
          name: "New Delivery Town",
          fee: 250,
          eta: "Afternoon / Evening",
          zone: "Nearby"
        });
        markDirty();
        renderDelivery();
      });

      bodyHost.querySelectorAll("[data-delete-area]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-delete-area"));
          draft.deliveryAreas.splice(idx, 1);
          markDirty();
          renderDelivery();
        });
      });

      bodyHost.querySelectorAll("[data-area-idx]").forEach((row) => {
        const idx = Number(row.getAttribute("data-area-idx"));
        row.querySelectorAll("[data-a-field]").forEach((input) => {
          const evt = input.tagName === "SELECT" ? "change" : "input";
          input.addEventListener(evt, () => {
            const field = input.getAttribute("data-a-field");
            draft.deliveryAreas[idx][field] = field === "fee" ? Number(input.value) || 0 : input.value;
            markDirty();
          });
        });
      });
    }

    function renderContent() {
      bodyHost.innerHTML = `
        <div class="card mb-2">
          <div class="admin-item-head">
            <h3 style="margin:0;">Customer Reviews (${draft.reviews.length})</h3>
            <button type="button" class="btn btn-primary btn-sm" id="admin-add-review-btn">+ Add Review</button>
          </div>
          <div class="admin-list mt-2">
            ${draft.reviews
              .map(
                (r, idx) => `
              <div class="admin-subcard" data-rev-idx="${idx}">
                <div class="admin-form-grid">
                  <label>
                    <span>Customer Name</span>
                    <input type="text" class="admin-input" data-r-field="name" value="${escapeHtml(r.name)}">
                  </label>
                  <label>
                    <span>Town / Area</span>
                    <input type="text" class="admin-input" data-r-field="area" value="${escapeHtml(r.area)}">
                  </label>
                  <label class="admin-span-2">
                    <span>Quote</span>
                    <textarea rows="2" class="admin-input" data-r-field="quote">${escapeHtml(r.quote)}</textarea>
                  </label>
                </div>
                <button type="button" class="btn btn-outline btn-sm mt-1" data-delete-rev="${idx}">Remove Review</button>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="card">
          <div class="admin-item-head">
            <h3 style="margin:0;">FAQs (${draft.faqs.length})</h3>
            <button type="button" class="btn btn-primary btn-sm" id="admin-add-faq-btn">+ Add FAQ</button>
          </div>
          <div class="admin-list mt-2">
            ${draft.faqs
              .map(
                (f, idx) => `
              <div class="admin-subcard" data-faq-idx="${idx}">
                <div class="admin-form-grid">
                  <label class="admin-span-2">
                    <span>Question</span>
                    <input type="text" class="admin-input" data-q-field="question" value="${escapeHtml(f.question)}">
                  </label>
                  <label class="admin-span-2">
                    <span>Answer</span>
                    <textarea rows="2" class="admin-input" data-q-field="answer">${escapeHtml(f.answer)}</textarea>
                  </label>
                </div>
                <button type="button" class="btn btn-outline btn-sm mt-1" data-delete-faq="${idx}">Remove FAQ</button>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `;

      document.getElementById("admin-add-review-btn")?.addEventListener("click", () => {
        draft.reviews.push({ name: "Customer", area: "Kalutara", quote: "Delicious cake slices!" });
        markDirty();
        renderContent();
      });

      document.getElementById("admin-add-faq-btn")?.addEventListener("click", () => {
        draft.faqs.push({ question: "New Question?", answer: "Answer details here." });
        markDirty();
        renderContent();
      });

      bodyHost.querySelectorAll("[data-delete-rev]").forEach((btn) => {
        btn.addEventListener("click", () => {
          draft.reviews.splice(Number(btn.getAttribute("data-delete-rev")), 1);
          markDirty();
          renderContent();
        });
      });

      bodyHost.querySelectorAll("[data-delete-faq]").forEach((btn) => {
        btn.addEventListener("click", () => {
          draft.faqs.splice(Number(btn.getAttribute("data-delete-faq")), 1);
          markDirty();
          renderContent();
        });
      });

      bodyHost.querySelectorAll("[data-rev-idx]").forEach((el) => {
        const idx = Number(el.getAttribute("data-rev-idx"));
        el.querySelectorAll("[data-r-field]").forEach((input) => {
          input.addEventListener("input", () => {
            draft.reviews[idx][input.getAttribute("data-r-field")] = input.value;
            markDirty();
          });
        });
      });

      bodyHost.querySelectorAll("[data-faq-idx]").forEach((el) => {
        const idx = Number(el.getAttribute("data-faq-idx"));
        el.querySelectorAll("[data-q-field]").forEach((input) => {
          input.addEventListener("input", () => {
            draft.faqs[idx][input.getAttribute("data-q-field")] = input.value;
            markDirty();
          });
        });
      });
    }

    function renderBusiness() {
      const b = draft.business;
      bodyHost.innerHTML = `
        <div class="card">
          <h3>Business &amp; Contact Settings</h3>
          <div class="admin-form-grid mt-2">
            <label>
              <span>Brand Name</span>
              <input type="text" class="admin-input" data-b-field="name" value="${escapeHtml(b.name)}">
            </label>
            <label>
              <span>Tagline</span>
              <input type="text" class="admin-input" data-b-field="tagline" value="${escapeHtml(b.tagline)}">
            </label>
            <label class="admin-span-2">
              <span>Footer Sub-Tagline</span>
              <input type="text" class="admin-input" data-b-field="subTagline" value="${escapeHtml(b.subTagline)}">
            </label>
            <label>
              <span>WhatsApp Number (94...)</span>
              <input type="text" class="admin-input" data-b-field="whatsappNumber" value="${escapeHtml(b.whatsappNumber)}">
            </label>
            <label>
              <span>Display Phone</span>
              <input type="text" class="admin-input" data-b-field="displayPhone" value="${escapeHtml(b.displayPhone)}">
            </label>
            <label>
              <span>Email</span>
              <input type="email" class="admin-input" data-b-field="email" value="${escapeHtml(b.email)}">
            </label>
            <label>
              <span>Facebook URL</span>
              <input type="url" class="admin-input" data-b-field="facebookUrl" value="${escapeHtml(b.facebookUrl)}">
            </label>
            <label>
              <span>Location</span>
              <input type="text" class="admin-input" data-b-field="location" value="${escapeHtml(b.location)}">
            </label>
            <label>
              <span>Order Hours</span>
              <input type="text" class="admin-input" data-b-field="orderHours" value="${escapeHtml(b.orderHours)}">
            </label>
          </div>
        </div>
      `;

      bodyHost.querySelectorAll("[data-b-field]").forEach((input) => {
        input.addEventListener("input", () => {
          draft.business[input.getAttribute("data-b-field")] = input.value;
          markDirty();
        });
      });
    }

    async function renderAdmins() {
      if (!backendAvailable) {
        bodyHost.innerHTML = `
          <div class="card">
            <h3>Backend Server Required</h3>
            <p class="text-muted">Run <code>node server.js</code> to manage admin accounts.</p>
          </div>
        `;
        return;
      }

      let users = [];
      try {
        const res = await fetch("/api/admin/users", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          users = data.users || [];
        }
      } catch (_) {}

      bodyHost.innerHTML = `
        <div class="card mb-2">
          <h3>Create New Admin Account</h3>
          <p class="text-muted" style="font-size:0.9rem;">Add an owner or manager account with full access to orders, customers, and menu settings.</p>
          <form id="admin-add-user-form" class="admin-form-grid mt-2">
            <label>
              <span>Full Name</span>
              <input type="text" id="new-admin-name" class="admin-input" placeholder="e.g. Baker Manager" required>
            </label>
            <label>
              <span>Email Address</span>
              <input type="email" id="new-admin-email" class="admin-input" placeholder="manager@slicehaven.lk" required>
            </label>
            <label>
              <span>Role</span>
              <input type="text" id="new-admin-role" class="admin-input" value="Manager" required>
            </label>
            <label>
              <span>Password (min 10 characters)</span>
              <input type="password" id="new-admin-password" class="admin-input" minlength="10" placeholder="Strong password" required>
            </label>
            <div class="admin-span-2">
              <button type="submit" class="btn btn-primary btn-sm">+ Create Admin Account</button>
            </div>
          </form>
        </div>

        <div class="card">
          <h3>Active Admin Accounts (${users.length})</h3>
          <div class="admin-list mt-2">
            ${
              users.length
                ? users
                    .map(
                      (u) => `
                  <div class="admin-subcard" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div>
                      <strong>${escapeHtml(u.name)}</strong> <span class="badge badge--popular">${escapeHtml(u.role)}</span>
                      <div class="text-muted" style="font-size:0.85rem;">${escapeHtml(u.email)}</div>
                    </div>
                    ${
                      currentAdmin && currentAdmin.id === u.id
                        ? `<span class="text-muted" style="font-size:0.84rem; font-weight:600;">Signed in now</span>`
                        : `<button type="button" class="btn btn-outline btn-sm" data-delete-admin="${u.id}">Remove</button>`
                    }
                  </div>
                `
                    )
                    .join("")
                : `<p class="text-muted" style="margin:0;">No database admin accounts yet. Create one above.</p>`
            }
          </div>
        </div>
      `;

      document.getElementById("admin-add-user-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const res = await fetch("/api/admin/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: document.getElementById("new-admin-name").value.trim(),
            email: document.getElementById("new-admin-email").value.trim(),
            role: document.getElementById("new-admin-role").value.trim(),
            password: document.getElementById("new-admin-password").value
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (App) App.showToast(data.error || "Could not create admin.");
          return;
        }
        if (App) App.showToast("New admin account created!");
        renderAdmins();
      });

      bodyHost.querySelectorAll("[data-delete-admin]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-delete-admin");
          if (!confirm("Remove this admin account?")) return;
          const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
          if (res.ok) {
            if (App) App.showToast("Admin account removed.");
            renderAdmins();
          }
        });
      });
    }

    function renderActiveTab() {
      if (activeTab === "dashboard") renderDashboard();
      else if (activeTab === "orders") renderOrders();
      else if (activeTab === "customers") renderCustomers();
      else if (activeTab === "flavours") renderFlavours();
      else if (activeTab === "delivery") renderDelivery();
      else if (activeTab === "content") renderContent();
      else if (activeTab === "business") renderBusiness();
      else if (activeTab === "admins") renderAdmins();
    }

    function switchTab(tab) {
      activeTab = tab;
      root.querySelectorAll("[data-admin-tab]").forEach((t) => {
        t.classList.toggle("is-active", t.getAttribute("data-admin-tab") === tab);
      });
      renderActiveTab();
    }

    root.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-admin-tab")));
    });

    if (saveBtn) saveBtn.onclick = saveConfig;
    if (exportBtn) exportBtn.onclick = exportConfigJs;
    if (resetBtn) resetBtn.onclick = resetChanges;

    updateBanner();
    renderActiveTab();
  }

  document.addEventListener("DOMContentLoaded", initAdmin);
  window.addEventListener("slicehaven:pageload", initAdmin);
})();
