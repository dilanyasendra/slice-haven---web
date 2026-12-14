/**
 * Slice Haven — Home Highlights, Delivery Areas, Gallery, FAQ & Contact Handlers
 */
(function () {
  const CFG = window.SLICE_HAVEN_CONFIG;
  const App = window.SliceHavenApp;

  function initPages() {
    // Home: Popular Flavours
    const popularHost = document.getElementById("popular-flavours-grid");
    if (popularHost) {
      const popular = CFG.flavours.filter((f) => f.popular).slice(0, 6);
      popularHost.innerHTML = popular.map((f) => App.renderFlavourCard(f)).join("");
    }

    // Home: Reviews
    const reviewsHost = document.getElementById("reviews-grid");
    if (reviewsHost) {
      reviewsHost.innerHTML = CFG.reviews
        .map(
          (r) => `
          <article class="card">
            <div style="color:#C89B3C; font-size:1.05rem; margin-bottom:8px;">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
            <p style="font-size:0.96rem; color:var(--ink-choco);">&ldquo;${r.quote}&rdquo;</p>
            <div style="margin-top:14px; font-size:0.86rem;">
              <strong>${r.author}</strong> &middot; <span class="text-muted">${r.area}</span><br>
              <span style="font-size:0.76rem; color:var(--ink-soft);">${r.source}</span>
            </div>
          </article>
        `
        )
        .join("");
    }

    // Delivery Areas Table & Demand Form
    const areasHost = document.getElementById("delivery-areas-tbody");
    if (areasHost) {
      areasHost.innerHTML = CFG.deliveryAreas
        .map(
          (a) => `
          <tr>
            <td><strong>${a.name}</strong></td>
            <td>${a.zone}</td>
            <td>${a.eta}</td>
            <td><strong>${App.formatLKR(a.fee)}</strong></td>
          </tr>
        `
        )
        .join("");
    }

    const areaRequestForm = document.getElementById("area-request-form");
    if (areaRequestForm) {
      areaRequestForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const town = document.getElementById("req-town").value.trim();
        const phone = document.getElementById("req-phone").value.trim();
        if (!town) return;
        const msg = `Hi Slice Haven! Could you please consider delivering to my area?\n- Town/Area: ${town}${phone ? `\n- Contact: ${phone}` : ""}`;
        window.open(App.getWhatsappUrl(msg), "_blank", "noopener");
        App.showToast("Opening WhatsApp with your area request!");
      });
    }

    // FAQ Accordion
    const faqHost = document.getElementById("faq-list");
    if (faqHost) {
      faqHost.innerHTML = CFG.faqs
        .map(
          (item, i) => `
          <div class="faq-item ${i === 0 ? "is-open" : ""}">
            <button type="button" class="faq-btn" aria-expanded="${i === 0 ? "true" : "false"}">
              <span>${item.question}</span>
              <span class="faq-icon" aria-hidden="true">+</span>
            </button>
            <div class="faq-answer">
              <p style="margin-bottom:0;">${item.answer}</p>
            </div>
          </div>
        `
        )
        .join("");

      faqHost.addEventListener("click", (e) => {
        const btn = e.target.closest(".faq-btn");
        if (!btn) return;
        const parent = btn.closest(".faq-item");
        const isOpen = parent.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(isOpen));
      });
    }

    // Gallery Lightbox & Filter
    const galleryGrid = document.getElementById("gallery-grid");
    if (galleryGrid) {
      const lightbox = document.getElementById("gallery-lightbox");
      const lbImg = document.getElementById("lightbox-img");
      const lbCap = document.getElementById("lightbox-caption");
      const lbClose = document.getElementById("lightbox-close");

      document.querySelectorAll("[data-gallery-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("[data-gallery-filter]").forEach((b) => b.classList.remove("is-active"));
          btn.classList.add("is-active");
          const filter = btn.getAttribute("data-gallery-filter");
          galleryGrid.querySelectorAll(".gallery-item").forEach((card) => {
            const show = filter === "all" || card.getAttribute("data-group") === filter;
            card.style.display = show ? "" : "none";
          });
        });
      });

      galleryGrid.addEventListener("click", (e) => {
        const card = e.target.closest(".gallery-item");
        if (!card || !lightbox) return;
        const img = card.querySelector("img");
        const cap = card.querySelector(".gallery-caption");
        lbImg.src = img.src;
        lbImg.alt = img.alt;
        lbCap.textContent = cap ? cap.textContent : "";
        lightbox.classList.add("is-open");
      });

      if (lbClose && lightbox) {
        lbClose.addEventListener("click", () => lightbox.classList.remove("is-open"));
        lightbox.addEventListener("click", (e) => {
          if (e.target === lightbox) lightbox.classList.remove("is-open");
        });
      }
    }

    // Contact Form -> WhatsApp
    const contactForm = document.getElementById("contact-form");
    if (contactForm) {
      contactForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("contact-name").value.trim();
        const phone = document.getElementById("contact-phone").value.trim();
        const topic = document.getElementById("contact-topic").value;
        const message = document.getElementById("contact-message").value.trim();
        const text = `Hi Slice Haven!\nName: ${name}\nPhone: ${phone}\nTopic: ${topic}\nMessage: ${message}`;
        window.open(App.getWhatsappUrl(text), "_blank", "noopener");
        App.showToast("Opening WhatsApp to send your message!");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initPages);
  window.addEventListener("slicehaven:pageload", initPages);
})();
