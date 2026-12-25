/**
 * Slice Haven — Customer Register, Sign In & Profile Page
 */
(function () {
  const App = window.SliceHavenApp;
  const CFG = window.SLICE_HAVEN_CONFIG;

  function initAccount() {
    const authCard = document.getElementById("customer-auth-card");
    const profileCard = document.getElementById("customer-profile-card");
    if (!authCard || !profileCard) return;

    const errBox = document.getElementById("customer-auth-error");
    const loginForm = document.getElementById("customer-login-form");
    const regForm = document.getElementById("customer-register-form");
    const areaSelect = document.getElementById("cust-reg-area");
    const logoutBtn = document.getElementById("customer-logout-btn");

    if (areaSelect && CFG && Array.isArray(CFG.deliveryAreas)) {
      areaSelect.innerHTML =
        `<option value="">Select your delivery area...</option>` +
        CFG.deliveryAreas
          .map((a) => `<option value="${a.name}">${a.name} (LKR ${a.fee})</option>`)
          .join("");
    }

    function showError(msg) {
      if (!errBox) return;
      if (!msg) {
        errBox.style.display = "none";
        errBox.textContent = "";
      } else {
        errBox.style.display = "block";
        errBox.textContent = msg;
      }
    }

    function renderView() {
      const cust = window.SLICE_HAVEN_CUSTOMER;
      if (cust) {
        authCard.style.display = "none";
        profileCard.style.display = "block";
        document.getElementById("cust-prof-name").textContent = cust.fullName;
        document.getElementById("cust-prof-email").textContent = cust.email;
        document.getElementById("cust-prof-phone").textContent = cust.phone;
        document.getElementById("cust-prof-area").textContent = cust.area;
        document.getElementById("cust-prof-address").textContent = cust.address;
      } else {
        authCard.style.display = "block";
        profileCard.style.display = "none";
      }
    }

    authCard.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-auth-tab");
        authCard.querySelectorAll("[data-auth-tab]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-auth-tab") === tab);
        });
        showError("");
        loginForm.style.display = tab === "login" ? "grid" : "none";
        regForm.style.display = tab === "register" ? "grid" : "none";
      });
    });

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError("");
      if (window.location.protocol === "file:") {
        showError("You opened this page as a local file. Double-click start-server.bat in g:\\slice haven, then use http://localhost:3000/account.html.");
        return;
      }
      try {
        const res = await fetch("/api/customers/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("cust-login-email").value.trim(),
            password: document.getElementById("cust-login-password").value
          })
        });
        const data = await res.json();
        if (!res.ok) {
          showError(data.error || "Sign in failed.");
          return;
        }
        window.SLICE_HAVEN_CUSTOMER = data.customer;
        window.dispatchEvent(new CustomEvent("slicehaven:customerchange", { detail: data.customer }));
        const nextUrl = new URLSearchParams(window.location.search).get("next");
        if (nextUrl && /^[\w-]+\.html$/.test(nextUrl)) {
          window.location.href = nextUrl;
          return;
        }
        renderView();
        if (App) App.showToast(`Welcome back, ${data.customer.fullName}!`);
      } catch {
        showError("Unable to reach server.");
      }
    });

    regForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError("");
      if (window.location.protocol === "file:") {
        showError("You opened this page as a local file. Double-click start-server.bat in g:\\slice haven, then use http://localhost:3000/account.html.");
        return;
      }
      try {
        const res = await fetch("/api/customers/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: document.getElementById("cust-reg-name").value.trim(),
            email: document.getElementById("cust-reg-email").value.trim(),
            phone: document.getElementById("cust-reg-phone").value.trim(),
            area: document.getElementById("cust-reg-area").value,
            address: document.getElementById("cust-reg-address").value.trim(),
            password: document.getElementById("cust-reg-password").value
          })
        });
        const data = await res.json();
        if (!res.ok) {
          showError(data.error || "Registration failed.");
          return;
        }
        window.SLICE_HAVEN_CUSTOMER = data.customer;
        window.dispatchEvent(new CustomEvent("slicehaven:customerchange", { detail: data.customer }));
        const nextUrl = new URLSearchParams(window.location.search).get("next");
        if (nextUrl && /^[\w-]+\.html$/.test(nextUrl)) {
          window.location.href = nextUrl;
          return;
        }
        renderView();
        if (App) App.showToast("Account created and saved!");
      } catch {
        showError("Unable to reach server.");
      }
    });

    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        await fetch("/api/customers/logout", { method: "POST" }).catch(() => {});
        window.SLICE_HAVEN_CUSTOMER = null;
        window.dispatchEvent(new CustomEvent("slicehaven:customerchange", { detail: null }));
        renderView();
        if (App) App.showToast("Signed out.");
      });
    }

    renderView();
  }

  document.addEventListener("DOMContentLoaded", initAccount);
  window.addEventListener("slicehaven:pageload", initAccount);
})();
