/**
 * Slice Haven — Our Flavours Menu & 20-Flavour Visual Chart
 */
(function () {
  const CFG = window.SLICE_HAVEN_CONFIG;
  const App = window.SliceHavenApp;

  function initFlavours() {
    const tabsHost = document.getElementById("flavour-tabs");
    const gridHost = document.getElementById("flavour-grid");
    const chartHost = document.getElementById("flavour-chart-grid");
    const countHost = document.getElementById("flavour-count");
    if (!tabsHost || !gridHost) return;

    const params = new URLSearchParams(window.location.search);
    let activeCat = params.get("category") || "all";
    if (!CFG.categories.some((c) => c.id === activeCat)) activeCat = "all";

    function renderTabs() {
      tabsHost.innerHTML = CFG.categories
        .map(
          (cat) => `
            <button
              type="button"
              class="filter-tab ${cat.id === activeCat ? "is-active" : ""}"
              data-cat="${cat.id}"
            >${cat.label}</button>
          `
        )
        .join("");
    }

    function renderGrid() {
      const list =
        activeCat === "all"
          ? CFG.flavours
          : CFG.flavours.filter((f) => f.category === activeCat);

      if (countHost) {
        countHost.textContent = `Showing ${list.length} flavour${list.length === 1 ? "" : "s"}`;
      }

      gridHost.innerHTML = list.map((f) => App.renderFlavourCard(f)).join("");
    }

    tabsHost.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeCat = btn.getAttribute("data-cat");
      renderTabs();
      renderGrid();
    });

    if (chartHost) {
      const chartItems = CFG.flavours
        .filter((f) => typeof f.chartOrder === "number")
        .sort((a, b) => a.chartOrder - b.chartOrder);

      chartHost.innerHTML = chartItems
        .map(
          (f) => `
            <div class="chart-tile is-clickable" data-view-product="${f.id}" tabindex="0" aria-label="View details for ${f.name}">
              <div class="chart-swatch" style="background:${f.swatch};">
                <span>#${String(f.chartOrder).padStart(2, "0")}</span>
                <span>${f.tags.includes("Eggless") ? "Eggless" : f.tier}</span>
              </div>
              <strong>${f.name}</strong>
              <span>${f.categoryLabel} &middot; ${App.formatLKR(f.price)}</span>
              <button type="button" class="btn btn-secondary btn-sm mt-1" data-add-slice="${f.id}">
                + Add Slice
              </button>
            </div>
          `
        )
        .join("");
    }

    renderTabs();
    renderGrid();
  }

  document.addEventListener("DOMContentLoaded", initFlavours);
  window.addEventListener("slicehaven:pageload", initFlavours);
})();
