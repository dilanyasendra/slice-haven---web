/**
 * Slice Haven — Shared Navigation, Box Cart State & UI Helpers
 */
(function () {
  const STORAGE_KEY = "sliceHavenBoxV1";
  const BOX_SIZE_KEY = "sliceHavenBoxSizeV1";
  const CFG = window.SLICE_HAVEN_CONFIG;

  function getAllowedBoxSizes() {
    const sizes = Array.isArray(CFG.ordering.boxSizes) && CFG.ordering.boxSizes.length
      ? CFG.ordering.boxSizes.map(Number).filter((n) => n > 0)
      : [4, 6];
    return sizes.length ? sizes : [4, 6];
  }

  function getBoxSize() {
    const allowed = getAllowedBoxSizes();
    try {
      const saved = Number(localStorage.getItem(BOX_SIZE_KEY));
      if (allowed.includes(saved)) return saved;
    } catch (_) {}
    const def = Number(CFG.ordering.slicesPerBox) || 4;
    return allowed.includes(def) ? def : allowed[0];
  }

  function setBoxSize(size) {
    const allowed = getAllowedBoxSizes();
    const target = allowed.includes(Number(size)) ? Number(size) : allowed[0];
    localStorage.setItem(BOX_SIZE_KEY, String(target));
    const current = getBox();
    if (current.length > target) {
      saveBox(current.slice(0, target));
      showToast(`Box updated to ${target} slices.`);
    } else {
      updateBoxBadges();
      window.dispatchEvent(new CustomEvent("slicehaven:boxchange", { detail: { box: current, boxSize: target } }));
    }
    return target;
  }

  function formatLKR(amount) {
    return `LKR ${Number(amount || 0).toLocaleString("en-LK")}`;
  }

  function getWhatsappUrl(text) {
    const base = `https://wa.me/${CFG.business.whatsappNumber}`;
    if (!text) return base;
    return `${base}?text=${encodeURIComponent(text)}`;
  }

  function getFlavourById(id) {
    return CFG.flavours.find((f) => f.id === id) || null;
  }

  function getBox() {
    const max = getBoxSize();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id) => Boolean(getFlavourById(id))).slice(0, max);
    } catch {
      return [];
    }
  }

  function saveBox(ids) {
    const max = getBoxSize();
    const clean = (ids || []).slice(0, max);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    updateBoxBadges();
    window.dispatchEvent(new CustomEvent("slicehaven:boxchange", { detail: { box: clean, boxSize: max } }));
  }

  function addSlice(flavourId) {
    const box = getBox();
    const max = getBoxSize();
    if (box.length >= max) {
      showToast(`Your box already has ${max} slices! Remove one in Build Your Box.`);
      return { ok: false, reason: "full" };
    }
    if (!CFG.ordering.allowDuplicateFlavours && box.includes(flavourId)) {
      showToast("Each slice in the box must be a different flavour.");
      return { ok: false, reason: "duplicate" };
    }
    const flavour = getFlavourById(flavourId);
    if (!flavour) return { ok: false, reason: "invalid" };
    box.push(flavourId);
    saveBox(box);
    showToast(`Added ${flavour.name} (${box.length}/${max})`);
    return { ok: true, count: box.length };
  }

  function removeSliceAt(index) {
    const box = getBox();
    if (index < 0 || index >= box.length) return;
    box.splice(index, 1);
    saveBox(box);
  }

  function clearBox() {
    saveBox([]);
  }

  function getBoxSummary() {
    const box = getBox();
    const max = getBoxSize();
    const items = box.map((id) => getFlavourById(id)).filter(Boolean);
    const subtotal = items.reduce((sum, item) => sum + item.price, 0);
    return {
      ids: box,
      items,
      count: items.length,
      max,
      isComplete: items.length === max,
      subtotal
    };
  }

  function showToast(message) {
    let el = document.getElementById("sh-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "sh-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-shown");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("is-shown"), 2600);
  }

  function updateBoxBadges() {
    const { count, max } = getBoxSummary();
    document.querySelectorAll("[data-box-count]").forEach((el) => {
      el.textContent = `${count}/${max}`;
    });
    const miniBar = document.getElementById("sh-mini-box-bar");
    if (miniBar) {
      const isBuilder = document.body.dataset.page === "build-box";
      if (count > 0 && !isBuilder) {
        miniBar.classList.add("is-visible");
        const label = miniBar.querySelector("[data-mini-label]");
        if (label) {
          label.textContent =
            count === max
              ? `Box full (${count} of ${max} slices ready!)`
              : `${count} of ${max} slices selected`;
        }
      } else {
        miniBar.classList.remove("is-visible");
      }
    }
  }

  function cakeLogoSvg() {
    return `<img src="assets/images/slice-haven-emblem.svg" alt="" class="brand-icon" width="40" height="40">`;
  }

  function ensureFavicon() {
    if (document.querySelector('link[rel="icon"]')) return;
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.href = "assets/images/slice-haven-emblem.svg";
    document.head.appendChild(link);
  }

  function whatsappIconSvg() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.97.58 3.88 1.67 5.51L2.5 22l4.71-1.23a9.86 9.86 0 004.83 1.25h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0012.04 2zm5.77 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.14-.96-.31-1.65-.61-2.9-1.26-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.82 2.02.9 2.17.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.31.38-.44.51-.14.14-.3.3-.13.59.17.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38z"/></svg>`;
  }

  function renderHeader() {
    const headerHost = document.getElementById("site-header");
    if (!headerHost) return;
    const active = document.body.dataset.page || "";
    const links = [
      { id: "home", href: "index.html", label: "Home" },
      { id: "flavours", href: "flavours.html", label: "Flavours" },
      { id: "how-it-works", href: "how-it-works.html", label: "How It Works" },
      { id: "gallery", href: "gallery.html", label: "Gallery" },
      { id: "about", href: "about.html", label: "About" },
      { id: "contact", href: "contact.html", label: "Contact" }
    ];
    const accountLabel = window.SLICE_HAVEN_CUSTOMER ? "My Account" : "Sign In";

    headerHost.className = "site-header";
    headerHost.innerHTML = `
      <div class="container header-inner">
        <a href="index.html" class="brand" aria-label="Slice Haven Home">
          ${cakeLogoSvg()}
          <span class="brand-text">
            <span class="brand-name">Slice Haven</span>
            <span class="brand-sub">Cake Slice Boxes &bull; Kalutara</span>
          </span>
        </a>

        <nav class="nav-desktop" aria-label="Main navigation">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="nav-link ${active === l.id ? "is-active" : ""}">${l.label}</a>`
            )
            .join("")}
        </nav>

        <div class="nav-actions">
          <a href="account.html" class="btn nav-signin ${active === "account" ? "is-active" : ""}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            <span>${accountLabel}</span>
          </a>
          <a href="build-box.html" class="btn btn-primary nav-cta">
            Build Your Box
          </a>
          <button type="button" class="menu-toggle" id="sh-menu-toggle" aria-expanded="false" aria-label="Open menu">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <div class="nav-mobile" id="sh-mobile-nav">
        <div class="nav-mobile-list">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="nav-link ${active === l.id ? "is-active" : ""}">${l.label}</a>`
            )
            .join("")}
          <a href="delivery-areas.html" class="nav-link ${active === "delivery" ? "is-active" : ""}">Delivery Areas</a>
          <a href="faq.html" class="nav-link ${active === "faq" ? "is-active" : ""}">FAQ</a>
        </div>
        <div class="nav-mobile-actions">
          <a href="account.html" class="btn nav-signin">${accountLabel}</a>
          <a href="build-box.html" class="btn btn-primary">Build Your Box</a>
          <a href="${getWhatsappUrl("Hi Slice Haven! I'd like to ask about a cake slice box.")}" target="_blank" rel="noopener" class="btn btn-whatsapp">Chat on WhatsApp</a>
        </div>
      </div>
    `;

    const toggle = document.getElementById("sh-menu-toggle");
    const mobileNav = document.getElementById("sh-mobile-nav");
    if (toggle && mobileNav) {
      toggle.addEventListener("click", () => {
        const open = mobileNav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(open));
      });
    }
  }

  function renderFooter() {
    const footerHost = document.getElementById("site-footer");
    if (!footerHost) return;
    footerHost.className = "site-footer";
    footerHost.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="index.html" class="brand" style="color:#FCF9F2; margin-bottom: 12px;">
              ${cakeLogoSvg()}
              <span>Slice Haven</span>
            </a>
            <p style="color:#D2C4A8; font-size:0.93rem; max-width:34ch;">
              ${CFG.business.subTagline}
            </p>
            <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:16px;">
              <a href="${getWhatsappUrl("Hi Slice Haven! I have a question about pre-ordering a cake box.")}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">
                WhatsApp Us
              </a>
              <a href="${CFG.business.facebookUrl}" target="_blank" rel="noopener" class="btn btn-facebook btn-sm">
                Facebook
              </a>
            </div>
          </div>

          <div>
            <h4>Explore</h4>
            <ul class="footer-links">
              <li><a href="index.html">Home</a></li>
              <li><a href="flavours.html">Our Flavours</a></li>
              <li><a href="build-box.html">Build Your Box</a></li>
              <li><a href="how-it-works.html">How It Works</a></li>
              <li><a href="gallery.html">Gallery</a></li>
            </ul>
          </div>

          <div>
            <h4>Customer Info</h4>
            <ul class="footer-links">
              <li><a href="delivery-areas.html">Delivery Areas</a></li>
              <li><a href="faq.html">FAQ</a></li>
              <li><a href="about.html">About Us</a></li>
              <li><a href="contact.html">Contact</a></li>
              <li><a href="terms.html">Terms &amp; Conditions</a></li>
              <li><a href="privacy.html">Privacy Policy</a></li>
            </ul>
          </div>

          <div>
            <h4>Order &amp; Hours</h4>
            <ul class="footer-links">
              <li>Area: ${CFG.business.location}</li>
              <li>Hours: ${CFG.business.orderHours}</li>
              <li>Notice: ${CFG.ordering.minNoticeDays} days pre-order</li>
              <li>Phone: ${CFG.business.displayPhone}</li>
              <li>Email: ${CFG.business.email}</li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} ${CFG.business.name}. Freshly baked in Kalutara.</span>
          <span>Pre-orders confirmed via WhatsApp</span>
        </div>
      </div>
    `;
  }

  function renderFloatingControls() {
    if (!document.getElementById("sh-mini-box-bar")) {
      const mini = document.createElement("div");
      mini.id = "sh-mini-box-bar";
      mini.className = "mini-box-bar";
      mini.innerHTML = `
        <span data-mini-label>0 of 4 slices selected</span>
        <a href="build-box.html" class="btn btn-primary btn-sm">Go to Box Builder &rarr;</a>
      `;
      document.body.appendChild(mini);
    }

    if (!document.getElementById("sh-wa-float")) {
      const wa = document.createElement("a");
      wa.id = "sh-wa-float";
      wa.className = "wa-float";
      wa.href = getWhatsappUrl("Hi Slice Haven! I'd like to ask about cake slice boxes.");
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.setAttribute("aria-label", "Message Slice Haven on WhatsApp");
      wa.innerHTML = whatsappIconSvg();
      document.body.appendChild(wa);
    }

    initRelaxingMusic();
  }

  function initRelaxingMusic() {
    if (document.getElementById("sh-music-float")) return;

    const btn = document.createElement("button");
    btn.id = "sh-music-float";
    btn.type = "button";
    btn.className = "music-float";
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", "Toggle relaxing background music");
    btn.innerHTML = `
      <span class="music-bars" aria-hidden="true"><span></span><span></span><span></span></span>
      <span class="music-label">Relaxing Music</span>
    `;
    document.body.appendChild(btn);

    const MUSIC_KEY = "sh_music_playing";
    // Sweet, cozy patisserie-lounge progression (Fmaj9 -> Dm9 -> Bbmaj7 -> C9sus4)
    const progression = [
      { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63, 392.0] },   // Fmaj9
      { bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63] },  // Dm9
      { bass: 116.54, notes: [233.08, 293.66, 349.23, 440.0, 523.25] }, // Bbmaj9
      { bass: 65.41, notes: [196.0, 233.08, 293.66, 329.63, 392.0] }    // C13sus4 -> warm resolve
    ];

    let ctx = null;
    let masterGain = null;
    let filterNode = null;
    let timerId = null;
    let isPlaying = false;
    let chordIdx = 0;
    let stepIdx = 0;

    function ensureAudio() {
      if (ctx) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0;

      filterNode = ctx.createBiquadFilter();
      filterNode.type = "lowpass";
      filterNode.frequency.value = 680;
      filterNode.Q.value = 0.4;

      const delay = ctx.createDelay();
      delay.delayTime.value = 0.44;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.24;

      filterNode.connect(masterGain);
      filterNode.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(masterGain);
      masterGain.connect(ctx.destination);
      return true;
    }

    function playFeltNote(freq, duration, peakGain = 0.085) {
      if (!ctx || !filterNode) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const env = ctx.createGain();

      // Pillowy felt-piano / warm Rhodes blend
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      harmonic.type = "triangle";
      harmonic.frequency.setValueAtTime(freq * 2, now);
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.14;

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + 0.34);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(env);
      env.connect(filterNode);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + duration + 0.08);
      harmonic.stop(now + duration + 0.08);
    }

    function scheduleTick() {
      if (!isPlaying) return;
      const chord = progression[chordIdx % progression.length];
      if (stepIdx === 0) {
        playFeltNote(chord.bass, 5.2, 0.095);
        playFeltNote(chord.notes[0], 4.4, 0.07);
      } else {
        const note = chord.notes[stepIdx % chord.notes.length];
        playFeltNote(note, 3.6, 0.065);
      }

      stepIdx += 1;
      if (stepIdx >= chord.notes.length) {
        stepIdx = 0;
        chordIdx = (chordIdx + 1) % progression.length;
      }
      timerId = window.setTimeout(scheduleTick, 1280);
    }

    function updateUi(playing) {
      btn.classList.toggle("is-playing", playing);
      btn.setAttribute("aria-pressed", String(playing));
      const label = btn.querySelector(".music-label");
      if (label) label.textContent = playing ? "Music: On" : "Relaxing Music";
    }

    function startMusic() {
      if (!ensureAudio()) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      isPlaying = true;
      try { localStorage.setItem(MUSIC_KEY, "on"); } catch (_) {}
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.5);
      updateUi(true);
      if (!timerId) scheduleTick();
    }

    function stopMusic() {
      isPlaying = false;
      try { localStorage.setItem(MUSIC_KEY, "off"); } catch (_) {}
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (ctx && masterGain) {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
      }
      updateUi(false);
    }

    btn.addEventListener("click", () => {
      if (isPlaying) {
        stopMusic();
      } else {
        startMusic();
      }
    });

    let savedMusic = null;
    try { savedMusic = localStorage.getItem(MUSIC_KEY); } catch (_) {}
    if (savedMusic === "on") {
      startMusic();
      const resumeIfSuspended = () => {
        if (isPlaying && ctx && ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        document.removeEventListener("pointerdown", resumeIfSuspended);
        document.removeEventListener("keydown", resumeIfSuspended);
        document.removeEventListener("touchstart", resumeIfSuspended);
      };
      document.addEventListener("pointerdown", resumeIfSuspended, { once: true });
      document.addEventListener("keydown", resumeIfSuspended, { once: true });
      document.addEventListener("touchstart", resumeIfSuspended, { once: true });
    }
  }

  function renderFlavourCard(flavour) {
    const badgesHtml = (flavour.tags || [])
      .map((tag) => {
        const key = tag.toLowerCase();
        return `<span class="badge badge--${key}">${tag}</span>`;
      })
      .join("");

    return `
      <article class="flavour-card is-clickable" data-category="${flavour.category}" data-view-product="${flavour.id}" tabindex="0" aria-label="View details for ${flavour.name}">
        <div class="flavour-media">
          <img src="${flavour.image}" alt="${flavour.name} cake slice" loading="lazy">
          ${badgesHtml ? `<div class="flavour-badges">${badgesHtml}</div>` : ""}
          <span class="flavour-quick-view">View Details</span>
        </div>
        <div class="flavour-body">
          <span class="flavour-cat">${flavour.categoryLabel}</span>
          <h3 class="flavour-title">${flavour.name}</h3>
          <p class="flavour-desc">${flavour.description}</p>
          <p class="flavour-allergens">Contains: ${flavour.allergens.join(", ")}</p>
          <div class="flavour-footer">
            <span class="flavour-price">${formatLKR(flavour.price)} <small>/ slice</small></span>
            <button type="button" class="btn btn-primary btn-sm" data-add-slice="${flavour.id}">
              + Add to Box
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function openProductModal(flavourId) {
    const flavour = getFlavourById(flavourId);
    if (!flavour) return;

    let modal = document.getElementById("sh-product-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "sh-product-modal";
      modal.className = "sh-product-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "sh-pm-title");
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal || e.target.closest("[data-close-pm]")) {
          modal.classList.remove("is-open");
          document.body.style.overflow = "";
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("is-open")) {
          modal.classList.remove("is-open");
          document.body.style.overflow = "";
        }
      });
    }

    const badgesHtml = (flavour.tags || [])
      .map((tag) => `<span class="badge badge--${tag.toLowerCase()}">${tag}</span>`)
      .join("");

    const isCream = flavour.category === "cream" || flavour.category === "swiss-roll";
    const storageTip = isCream
      ? "Keep refrigerated and enjoy within 2 days for peak whipped cream freshness."
      : "Store airtight at cool room temperature (1 day) or refrigerated up to 3–4 days. Rest 15 mins before serving.";

    modal.innerHTML = `
      <div class="sh-pm-card">
        <button type="button" class="sh-pm-close" data-close-pm aria-label="Close product details">&times;</button>
        <div class="sh-pm-grid">
          <div class="sh-pm-media">
            <img src="${flavour.image}" alt="${flavour.name} cake slice">
            ${badgesHtml ? `<div class="flavour-badges">${badgesHtml}</div>` : ""}
          </div>
          <div class="sh-pm-body">
            <span class="flavour-cat">${flavour.categoryLabel} &bull; ${flavour.tier} Tier</span>
            <h2 id="sh-pm-title" class="sh-pm-title">${flavour.name}</h2>
            <div class="sh-pm-price">${formatLKR(flavour.price)} <small>/ individual slice</small></div>
            <p class="sh-pm-desc">${flavour.description}</p>

            <div class="sh-pm-specs">
              <div class="sh-pm-spec">
                <span>Allergens</span>
                <strong>${flavour.allergens.join(", ")}</strong>
              </div>
              <div class="sh-pm-spec">
                <span>Pre-Order Notice</span>
                <strong>Min ${CFG.ordering.minNoticeDays} days (before ${CFG.ordering.cutoffTime})</strong>
              </div>
              <div class="sh-pm-spec sh-pm-spec--full">
                <span>Freshness &amp; Storage</span>
                <strong>${storageTip}</strong>
              </div>
            </div>

            <div class="sh-pm-actions">
              <button type="button" class="btn btn-primary" data-add-slice="${flavour.id}">
                + Add to My Box
              </button>
              <a href="build-box.html" class="btn btn-outline">
                Go to Box Builder
              </a>
            </div>
          </div>
        </div>
      </div>
    `;

    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function bindProductDetailCards() {
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-add-slice], [data-inc-id], [data-dec-id], button, a")) return;
      const trigger = e.target.closest("[data-view-product]");
      if (!trigger) return;
      const id = trigger.getAttribute("data-view-product");
      openProductModal(id);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const trigger = e.target.closest("[data-view-product]");
      if (!trigger || trigger.tagName === "BUTTON" || trigger.tagName === "A") return;
      e.preventDefault();
      openProductModal(trigger.getAttribute("data-view-product"));
    });
  }

  function openBoxSizeModal(targetHref = "build-box.html") {
    let modal = document.getElementById("sh-boxsize-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "sh-boxsize-modal";
      modal.className = "sh-product-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "sh-bs-title");
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal || e.target.closest("[data-close-bs]")) {
          modal.classList.remove("is-open");
          document.body.style.overflow = "";
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("is-open")) {
          modal.classList.remove("is-open");
          document.body.style.overflow = "";
        }
      });
    }

    const activeSize = getBoxSize();
    const options = Array.isArray(CFG.ordering.boxOptions) && CFG.ordering.boxOptions.length
      ? CFG.ordering.boxOptions
      : getAllowedBoxSizes().map((size) => ({
          size,
          label: `${size}-Slice Box`,
          note: size === 6 ? "Extra slices for family & parties" : "Classic box for sharing or gifting"
        }));

    modal.innerHTML = `
      <div class="sh-pm-card sh-bs-card">
        <button type="button" class="sh-pm-close" data-close-bs aria-label="Close box size picker">&times;</button>
        <div style="padding: 28px 24px 24px;">
          <span class="eyebrow">Choose Box Size</span>
          <h2 id="sh-bs-title" style="margin: 10px 0 6px;">How many slices would you like?</h2>
          <p class="text-muted" style="margin-bottom: 18px; font-size: 0.94rem;">
            Pick your cake box size to start choosing your flavours.
          </p>
          <div class="sh-bs-grid">
            ${options
              .map(
                (opt) => `
              <button type="button" class="sh-bs-option ${activeSize === opt.size ? "is-active" : ""}" data-choose-box-size="${opt.size}">
                <span class="sh-bs-count">${opt.size}</span>
                <strong>${opt.label}</strong>
                <span>${opt.note}</span>
              </button>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    modal.querySelectorAll("[data-choose-box-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = Number(btn.getAttribute("data-choose-box-size"));
        setBoxSize(chosen);
        modal.classList.remove("is-open");
        document.body.style.overflow = "";
        const mobileNav = document.getElementById("sh-mobile-nav");
        if (mobileNav) mobileNav.classList.remove("is-open");
        if (document.body.dataset.page === "build-box") {
          window.dispatchEvent(new CustomEvent("slicehaven:pageload"));
        } else {
          window.location.href = targetHref;
        }
      });
    });

    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function bindTopBoxButtons() {
    document.addEventListener("click", (e) => {
      const topBtn = e.target.closest(".nav-cta, .nav-mobile-actions a[href='build-box.html']");
      if (!topBtn) return;
      e.preventDefault();
      e.stopPropagation();
      openBoxSizeModal(topBtn.getAttribute("href") || "build-box.html");
    }, true);
  }

  function bindGlobalAddButtons() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add-slice]");
      if (!btn) return;
      const id = btn.getAttribute("data-add-slice");
      addSlice(id);
    });
  }

  window.SliceHavenApp = {
    formatLKR,
    getWhatsappUrl,
    getFlavourById,
    getAllowedBoxSizes,
    getBoxSize,
    setBoxSize,
    getBox,
    saveBox,
    addSlice,
    removeSliceAt,
    clearBox,
    getBoxSummary,
    showToast,
    renderFlavourCard,
    openProductModal,
    openBoxSizeModal,
    updateBoxBadges
  };

  function hydrateConfigBindings() {
    document.querySelectorAll("[data-wa-link]").forEach((el) => {
      el.href = getWhatsappUrl("Hi Slice Haven! I have a question.");
    });
    document.querySelectorAll("[data-fb-link]").forEach((el) => {
      el.href = CFG.business.facebookUrl;
    });
    document.querySelectorAll("[data-phone-text]").forEach((el) => {
      el.textContent = CFG.business.displayPhone;
    });
    document.querySelectorAll("[data-email-text]").forEach((el) => {
      el.textContent = CFG.business.email;
    });
    document.querySelectorAll("[data-hours-text]").forEach((el) => {
      el.textContent = CFG.business.orderHours;
    });
    document.querySelectorAll("[data-location-text]").forEach((el) => {
      el.textContent = CFG.business.location;
    });
  }

  function initPageLoader() {
    if (document.getElementById("sh-page-loader")) return;
    const loader = document.createElement("div");
    loader.id = "sh-page-loader";
    loader.className = "sh-loader";
    loader.setAttribute("aria-hidden", "true");
    loader.innerHTML = `
      <div class="sh-loader-inner">
        <div class="sh-loader-logo">${cakeLogoSvg()}</div>
        <div class="sh-loader-brand">Slice Haven</div>
        <div class="sh-loader-bar"><span></span></div>
      </div>
    `;
    document.body.appendChild(loader);

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      loader.classList.add("is-done");
      setTimeout(() => loader.remove(), 520);
    };

    if (document.readyState === "complete") {
      setTimeout(dismiss, 240);
    } else {
      window.addEventListener("load", () => setTimeout(dismiss, 260), { once: true });
      setTimeout(dismiss, 900);
    }
  }

  function initScrollProgress() {
    if (document.getElementById("sh-scroll-progress")) return;
    const bar = document.createElement("div");
    bar.id = "sh-scroll-progress";
    bar.className = "sh-scroll-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    const header = document.getElementById("site-header");
    const update = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      bar.style.width = `${pct}%`;
      if (header) {
        header.classList.toggle("is-scrolled", scrollTop > 18);
      }
    };

    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  function initImageLoadingEffects() {
    const imgs = document.querySelectorAll("img");
    imgs.forEach((img) => {
      const wrap = img.closest(".flavour-media, .cat-card, .gallery-card, .hero-card");
      if (!img.complete) {
        img.classList.add("sh-img-pending");
        if (wrap) wrap.classList.add("is-loading");
        const onReady = () => {
          img.classList.remove("sh-img-pending");
          img.classList.add("sh-img-loaded");
          if (wrap) wrap.classList.remove("is-loading");
        };
        img.addEventListener("load", onReady, { once: true });
        img.addEventListener("error", onReady, { once: true });
      } else {
        img.classList.add("sh-img-loaded");
      }
    });
  }

  function initScrollReveal() {
    const targets = document.querySelectorAll(
      ".section-head, .flavour-card, .cat-card, .step-card, .testimonial-card, .gallery-card, .info-card, .faq-item, .hero-card, .delivery-callout"
    );
    if (!targets.length) return;

    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );

    targets.forEach((el, idx) => {
      el.classList.add("sh-reveal");
      el.style.setProperty("--reveal-delay", `${(idx % 4) * 55}ms`);
      observer.observe(el);
    });
  }

  function initInteractiveEffects() {
    // Golden ripple on primary & secondary buttons
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-primary, .btn-secondary, .btn-outline");
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "sh-ripple";
      const size = Math.max(rect.width, rect.height);
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    });

    // Badge pop when a slice is added
    window.addEventListener("slicehaven:boxchange", () => {
      document.querySelectorAll("[data-box-count]").forEach((el) => {
        el.classList.remove("sh-pop");
        void el.offsetWidth;
        el.classList.add("sh-pop");
      });
    });

    // Subtle pointer tilt on cards for desktop fine pointers
    if (window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.addEventListener("mousemove", (e) => {
        const card = e.target.closest(".flavour-card, .cat-card, .hero-card");
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty("--tilt-x", `${(-y * 4.5).toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${(x * 4.5).toFixed(2)}deg`);
        card.style.setProperty("--glow-x", `${((x + 0.5) * 100).toFixed(1)}%`);
        card.style.setProperty("--glow-y", `${((y + 0.5) * 100).toFixed(1)}%`);
      });

      document.addEventListener("mouseout", (e) => {
        const card = e.target.closest(".flavour-card, .cat-card, .hero-card");
        if (card && !card.contains(e.relatedTarget)) {
          card.style.removeProperty("--tilt-x");
          card.style.removeProperty("--tilt-y");
        }
      });
    }
  }

  function initPjaxNavigation() {
    if (window.location.protocol === "file:") return;

    const loadedScripts = new Set(
      Array.from(document.scripts)
        .map((s) => s.getAttribute("src"))
        .filter(Boolean)
    );
    let navigating = false;

    function loadScript(src) {
      return new Promise((resolve) => {
        if (loadedScripts.has(src)) {
          resolve();
          return;
        }
        const s = document.createElement("script");
        s.src = src;
        s.onload = () => {
          loadedScripts.add(src);
          resolve();
        };
        s.onerror = () => resolve();
        document.body.appendChild(s);
      });
    }

    async function navigateTo(url, pushState) {
      if (navigating) return;
      navigating = true;
      try {
        const res = await fetch(url, { credentials: "same-origin" });
        if (!res.ok) {
          window.location.href = url;
          return;
        }
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const newMain = doc.querySelector("main");
        const curMain = document.querySelector("main");
        if (!newMain || !curMain) {
          window.location.href = url;
          return;
        }

        curMain.replaceWith(newMain);
        newMain.classList.add("sh-page-enter");
        document.title = doc.title;
        document.body.dataset.page = doc.body.dataset.page || "";

        if (pushState) {
          window.history.pushState({ url }, "", url);
        }

        renderHeader();
        hydrateConfigBindings();
        updateBoxBadges();
        initImageLoadingEffects();
        initScrollReveal();

        const targetScripts = Array.from(doc.querySelectorAll("script[src]"))
          .map((s) => s.getAttribute("src"))
          .filter((src) => src && src !== "js/config.js" && src !== "js/app.js");

        for (const src of targetScripts) {
          await loadScript(src);
        }

        window.dispatchEvent(new CustomEvent("slicehaven:pageload"));

        const parsed = new URL(url, window.location.href);
        if (parsed.hash) {
          const targetEl = document.getElementById(parsed.hash.slice(1));
          if (targetEl) targetEl.scrollIntoView();
        } else {
          window.scrollTo(0, 0);
        }
        window.dispatchEvent(new Event("scroll"));
      } catch {
        window.location.href = url;
      } finally {
        navigating = false;
      }
    }

    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const link = e.target.closest("a[href]");
      if (!link) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;

      const rawHref = link.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;

      let targetUrl;
      try {
        targetUrl = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (targetUrl.origin !== window.location.origin) return;
      if (
        targetUrl.pathname === window.location.pathname &&
        targetUrl.search === window.location.search &&
        targetUrl.hash
      ) {
        return;
      }

      e.preventDefault();
      navigateTo(targetUrl.href, true);
    });

    window.addEventListener("popstate", () => {
      navigateTo(window.location.href, false);
    });
  }

  async function syncRemoteConfig() {
    if (window.location.protocol === "file:") {
      try {
        const probe = await fetch("http://localhost:3000/api/config", { mode: "no-cors" });
        if (probe) {
          const page = window.location.pathname.split("/").pop() || "index.html";
          window.location.href = `http://localhost:3000/${page}${window.location.search}${window.location.hash}`;
        }
      } catch (_) {}
      return;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch("/api/config", { signal: controller.signal, cache: "no-store" });
      clearTimeout(timer);
      if (!res.ok) return;
      const remote = await res.json();
      if (remote && remote.business && Array.isArray(remote.flavours)) {
        Object.assign(window.SLICE_HAVEN_CONFIG, remote);
      }
      const custRes = await fetch("/api/customers/me", { cache: "no-store" });
      if (custRes.ok) {
        const custData = await custRes.json();
        window.SLICE_HAVEN_CUSTOMER = custData.authenticated ? custData.customer : null;
      }
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", async () => {
    ensureFavicon();
    initPageLoader();
    await syncRemoteConfig();
    renderHeader();
    renderFooter();
    renderFloatingControls();
    hydrateConfigBindings();
    bindGlobalAddButtons();
    bindTopBoxButtons();
    bindProductDetailCards();
    updateBoxBadges();
    window.addEventListener("slicehaven:customerchange", () => {
      renderHeader();
      updateBoxBadges();
    });
    window.addEventListener("slicehaven:pageload", () => {
      const m = document.getElementById("sh-product-modal");
      if (m) m.classList.remove("is-open");
      const bs = document.getElementById("sh-boxsize-modal");
      if (bs) bs.classList.remove("is-open");
      document.body.style.overflow = "";
    });
    initScrollProgress();
    initImageLoadingEffects();
    initScrollReveal();
    initInteractiveEffects();
    initPjaxNavigation();
    window.dispatchEvent(new CustomEvent("slicehaven:pageload"));
  });
})();
