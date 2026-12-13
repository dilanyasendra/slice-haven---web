/**
 * Slice Haven — Shared Navigation, Box Cart State & UI Helpers
 */
(function () {
  const STORAGE_KEY = "sliceHavenBoxV1";
  const CFG = window.SLICE_HAVEN_CONFIG;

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
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id) => Boolean(getFlavourById(id))).slice(0, CFG.ordering.slicesPerBox);
    } catch {
      return [];
    }
  }

  function saveBox(ids) {
    const clean = (ids || []).slice(0, CFG.ordering.slicesPerBox);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    updateBoxBadges();
    window.dispatchEvent(new CustomEvent("slicehaven:boxchange", { detail: { box: clean } }));
  }

  function addSlice(flavourId) {
    const box = getBox();
    const max = CFG.ordering.slicesPerBox;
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
    const items = box.map((id) => getFlavourById(id)).filter(Boolean);
    const subtotal = items.reduce((sum, item) => sum + item.price, 0);
    return {
      ids: box,
      items,
      count: items.length,
      max: CFG.ordering.slicesPerBox,
      isComplete: items.length === CFG.ordering.slicesPerBox,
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
      el.textContent = count > 0 ? `${count}/${max}` : "0/4";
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
    return `
      <svg class="brand-icon" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="#F5EEDB"/>
        <path d="M9 21.5L27.5 11.5C29.8 14.2 31 17.5 31 21.5H9Z" fill="#D9B45A"/>
        <path d="M9 21.5H31V29.5C31 30.6 30.1 31.5 29 31.5H11C9.9 31.5 9 30.6 9 29.5V21.5Z" fill="#231B12"/>
        <path d="M9 25.5H31" stroke="#FCF9F2" stroke-width="2.2"/>
        <circle cx="24" cy="12" r="3" fill="#C89B3C"/>
      </svg>
    `;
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

    headerHost.className = "site-header";
    headerHost.innerHTML = `
      <div class="container header-inner">
        <a href="index.html" class="brand" aria-label="Slice Haven Home">
          ${cakeLogoSvg()}
          <span>
            Slice Haven
            <span class="brand-sub">Kalutara Cake Boxes</span>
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
          <a href="build-box.html" class="btn btn-primary nav-cta">
            Build Your Box
            <span class="nav-cta-count" data-box-count>0/4</span>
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
          <a href="build-box.html" class="btn btn-primary">Build Your Box (<span data-box-count>0/4</span>)</a>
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
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 329.63], // Dm9
      [130.81, 164.81, 196.0, 246.94]  // Cmaj7
    ];

    let ctx = null;
    let masterGain = null;
    let filterNode = null;
    let timerId = null;
    let isPlaying = false;
    let chordIdx = 0;
    let noteIdx = 0;

    function ensureAudio() {
      if (ctx) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0;

      filterNode = ctx.createBiquadFilter();
      filterNode.type = "lowpass";
      filterNode.frequency.value = 920;

      const delay = ctx.createDelay();
      delay.delayTime.value = 0.38;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;

      filterNode.connect(masterGain);
      filterNode.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(masterGain);
      masterGain.connect(ctx.destination);
      return true;
    }

    function playSoftNote(freq, duration) {
      if (!ctx || !filterNode) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(filterNode);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    function scheduleTick() {
      if (!isPlaying) return;
      const chord = chords[chordIdx % chords.length];
      if (noteIdx === 0) {
        playSoftNote(chord[0] * 0.5, 4.2); // warm bass root
      }
      playSoftNote(chord[noteIdx % chord.length], 2.8);
      noteIdx += 1;
      if (noteIdx >= chord.length) {
        noteIdx = 0;
        chordIdx = (chordIdx + 1) % chords.length;
      }
      timerId = window.setTimeout(scheduleTick, 1050);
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
        ctx.resume();
      }
      isPlaying = true;
      sessionStorage.setItem(MUSIC_KEY, "on");
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(0.22, ctx.currentTime, 0.35);
      updateUi(true);
      if (!timerId) scheduleTick();
    }

    function stopMusic() {
      isPlaying = false;
      sessionStorage.setItem(MUSIC_KEY, "off");
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (ctx && masterGain) {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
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

    if (sessionStorage.getItem(MUSIC_KEY) === "on") {
      const resumeOnGesture = () => {
        if (!isPlaying && sessionStorage.getItem(MUSIC_KEY) === "on") {
          startMusic();
        }
        document.removeEventListener("pointerdown", resumeOnGesture);
        document.removeEventListener("keydown", resumeOnGesture);
      };
      document.addEventListener("pointerdown", resumeOnGesture, { once: true });
      document.addEventListener("keydown", resumeOnGesture, { once: true });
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
      <article class="flavour-card" data-category="${flavour.category}">
        <div class="flavour-media">
          <img src="${flavour.image}" alt="${flavour.name} cake slice" loading="lazy">
          ${badgesHtml ? `<div class="flavour-badges">${badgesHtml}</div>` : ""}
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
    getBox,
    saveBox,
    addSlice,
    removeSliceAt,
    clearBox,
    getBoxSummary,
    showToast,
    renderFlavourCard,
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

  document.addEventListener("DOMContentLoaded", () => {
    renderHeader();
    renderFooter();
    renderFloatingControls();
    hydrateConfigBindings();
    bindGlobalAddButtons();
    updateBoxBadges();
  });
})();
