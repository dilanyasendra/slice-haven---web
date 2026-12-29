/**
 * Slice Haven — Lightweight Backend & SQLite Database Server
 * Zero external dependencies (uses Node.js built-in http + node:sqlite).
 *
 * Run: node server.js
 * Env: PORT=3000  ADMIN_PASSWORD must be set (10+ characters)
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { DatabaseSync } = require("node:sqlite");

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 10
  ? process.env.ADMIN_PASSWORD
  : null;

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const DB_PATH = path.join(DATA_DIR, "slice-haven.db");
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon"
};

const PUBLIC_ROOT_HTML = /^\/[\w-]+\.html$/;
const PUBLIC_DIRS = /^\/(css|js|assets)\//;

function isPublicPath(p) {
  if (p.includes("..") || p.includes("\0")) return false;
  return PUBLIC_ROOT_HTML.test(p) || PUBLIC_DIRS.test(p);
}

function passwordMatches(input) {
  if (!ADMIN_PASSWORD) return false;
  const a = crypto.createHash("sha256").update(String(input)).digest();
  const b = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()"
};

const hits = new Map();
function tooMany(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
function clientIp(req) {
  if (process.env.TRUST_PROXY === "1") {
    const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (fwd) return fwd;
  }
  return req.socket.remoteAddress || "unknown";
}

setInterval(() => {
  const now = Date.now();
  for (const [key, list] of hits.entries()) {
    const fresh = list.filter((t) => now - t < 60 * 60 * 1000);
    if (fresh.length) hits.set(key, fresh);
    else hits.delete(key);
  }
  try {
    const iso = new Date(now).toISOString();
    db.prepare("DELETE FROM admin_sessions WHERE expires_at < ?").run(iso);
    db.prepare("DELETE FROM customer_sessions WHERE expires_at < ?").run(iso);
  } catch (_) {}
}, 15 * 60 * 1000).unref();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sessionCookie(value, maxAge, name = "sh_admin_session") {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function parseCutoff(str) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(str || "");
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return { h, min: Number(m[2]) };
}

function colomboNowParts() {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute)
  };
}

function minDeliveryDate(cfg) {
  const now = colomboNowParts();
  let days = Number(cfg.ordering.minNoticeDays) || 0;
  const c = parseCutoff(cfg.ordering.cutoffTime);
  if (c && (now.hour > c.h || (now.hour === c.h && now.minute >= c.min))) days += 1;
  const utc = new Date(Date.UTC(now.year, now.month - 1, now.day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isRealDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidSriLankanPhone(raw) {
  const digits = String(raw || "").replace(/[\s\-()]/g, "");
  return /^(\+94|0)?7\d{8}$/.test(digits) || /^(\+94|0)\d{9}$/.test(digits);
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS site_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    area TEXT NOT NULL,
    address TEXT NOT NULL,
    delivery_date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    notes TEXT DEFAULT '',
    slices_json TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    delivery_fee INTEGER NOT NULL,
    total INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    admin_id INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Owner',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    area TEXT NOT NULL,
    address TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_sessions (
    token TEXT PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
`);

function loadSeedConfigFromFile() {
  const configPath = path.join(ROOT_DIR, "js", "config.js");
  const code = fs.readFileSync(configPath, "utf8");
  const sandbox = { window: {}, localStorage: { getItem: () => null } };
  vm.runInNewContext(code, sandbox);
  return sandbox.window.SLICE_HAVEN_CONFIG;
}

function getStoredConfig() {
  const row = db.prepare("SELECT value FROM site_config WHERE key = 'main'").get();
  if (row) {
    const parsed = JSON.parse(row.value);
    if (parsed.ordering && !Array.isArray(parsed.ordering.boxSizes)) {
      parsed.ordering.boxSizes = [4, 6];
      parsed.ordering.boxOptions = [
        { size: 4, label: "4-Slice Box", note: "Classic box — ideal for 2–4 people or gifting" },
        { size: 6, label: "6-Slice Box", note: "Celebration box — extra slices for family & parties" }
      ];
    }
    return parsed;
  }
  const seed = loadSeedConfigFromFile();
  const now = new Date().toISOString();
  db.prepare("INSERT INTO site_config (key, value, updated_at) VALUES ('main', ?, ?)").run(
    JSON.stringify(seed),
    now
  );
  return seed;
}

// Ensure initial config is seeded on startup
getStoredConfig();
try {
  db.exec("ALTER TABLE admin_sessions ADD COLUMN admin_id INTEGER DEFAULT 0;");
} catch (_) {}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    if (k) out[k] = v;
  });
  return out;
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  const token = cookies.sh_admin_session;
  if (!token) return null;
  const row = db.prepare("SELECT admin_id, expires_at FROM admin_sessions WHERE token = ?").get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM admin_sessions WHERE token = ?").run(token);
    return null;
  }
  if (row.admin_id && row.admin_id > 0) {
    const user = db.prepare("SELECT id, name, email, role FROM admin_users WHERE id = ?").get(row.admin_id);
    if (!user) return null;
    return user;
  }
  return { id: 0, name: "Owner", email: "", role: "Owner" };
}

function isAdminAuthenticated(req) {
  return Boolean(getAuthenticatedAdmin(req));
}

function getAuthenticatedCustomer(req) {
  const cookies = parseCookies(req);
  const token = cookies.sh_customer_session;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT c.id, c.full_name, c.email, c.phone, c.area, c.address, s.expires_at
       FROM customer_sessions s
       JOIN customers c ON c.id = s.customer_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM customer_sessions WHERE token = ?").run(token);
    return null;
  }
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    area: row.area,
    address: row.address
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function serveStaticFile(reqPath, res) {
  let relPath = decodeURIComponent(reqPath.split("?")[0]);
  if (relPath === "/") relPath = "/index.html";

  if (!isPublicPath(relPath)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  const segments = relPath.split("/").filter(Boolean);
  const fullPath = path.resolve(ROOT_DIR, ...segments);
  const rootResolved = path.resolve(ROOT_DIR);
  if (fullPath !== rootResolved && !fullPath.startsWith(rootResolved + path.sep)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": mime });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  try {
    // Public: Get site config
    if (req.method === "GET" && pathname === "/api/config") {
      return sendJson(res, 200, getStoredConfig());
    }

    // Public: Create pre-order (requires signed-in customer)
    if (req.method === "POST" && pathname === "/api/orders") {
      const customer = getAuthenticatedCustomer(req);
      if (!customer) {
        return sendJson(res, 401, { error: "Please sign in or register first to place an order." });
      }
      if (tooMany(`order:${clientIp(req)}`, 10, 60 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many orders. Please try again later." });
      }
      const body = await readJsonBody(req);
      const {
        customerName,
        phone,
        area,
        address,
        landmark = "",
        deliveryDate,
        timeSlot,
        paymentMethod,
        notes = "",
        slices = []
      } = body;

      const cfg = getStoredConfig();
      const flavours = (Array.isArray(slices) ? slices : []).map((s) =>
        cfg.flavours.find((f) => f.id === s.id)
      );
      const allowedSizes = Array.isArray(cfg.ordering.boxSizes) && cfg.ordering.boxSizes.length
        ? cfg.ordering.boxSizes.map(Number)
        : [Number(cfg.ordering.slicesPerBox) || 4];
      if (!allowedSizes.includes(flavours.length) || flavours.some((f) => !f)) {
        return sendJson(res, 400, { error: `Invalid slices. Allowed box sizes: ${allowedSizes.join(" or ")} slices.` });
      }
      if (!cfg.ordering.allowDuplicateFlavours && new Set(flavours.map((f) => f.id)).size !== flavours.length) {
        return sendJson(res, 400, { error: "Duplicate flavours are not allowed." });
      }
      const areaObj = cfg.deliveryAreas.find((a) => a.name === area);
      if (!areaObj) return sendJson(res, 400, { error: "Unknown delivery area." });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(deliveryDate)) || !isRealDate(String(deliveryDate))) {
        return sendJson(res, 400, { error: "Invalid date." });
      }
      if (String(deliveryDate) < minDeliveryDate(cfg)) {
        return sendJson(res, 400, { error: "Delivery date is too soon." });
      }
      if (!isValidSriLankanPhone(phone)) {
        return sendJson(res, 400, { error: "Invalid phone number." });
      }

      const subtotal = flavours.reduce((n, f) => n + Number(f.price), 0);
      const deliveryFee = Number(areaObj.fee);
      const total = subtotal + deliveryFee;
      const cleanSlices = flavours.map((f) => ({ id: f.id, name: f.name, price: f.price }));

      const cut = (v, n) => String(v || "").trim().slice(0, n);
      const cleanName = cut(customerName, 80);
      const cleanPhone = cut(phone, 20);
      const cleanAddress = cut(address, 300);
      const cleanLandmark = cut(landmark, 120);
      const cleanNotes = cut(notes, 500);
      if (cleanName.length < 2) return sendJson(res, 400, { error: "Invalid name." });
      if (cleanAddress.length < 5) return sendJson(res, 400, { error: "Invalid address." });
      const storedNotes = cleanLandmark
        ? `${cleanNotes}${cleanNotes ? "\n" : ""}Landmark: ${cleanLandmark}`.slice(0, 500)
        : cleanNotes;

      const now = new Date().toISOString();
      let info = null;
      let orderCode = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        orderCode = "SH-" + crypto.randomBytes(3).toString("hex").toUpperCase();
        try {
          info = db
            .prepare(
              `INSERT INTO orders (
                order_code, customer_name, phone, area, address,
                delivery_date, time_slot, payment_method, notes,
                slices_json, subtotal, delivery_fee, total, status, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
            )
            .run(
              orderCode,
              cleanName,
              cleanPhone,
              areaObj.name,
              cleanAddress,
              String(deliveryDate),
              cut(timeSlot, 80),
              cut(paymentMethod || "Cash on Delivery", 40),
              storedNotes,
              JSON.stringify(cleanSlices),
              subtotal,
              deliveryFee,
              total,
              now
            );
          break;
        } catch (err) {
          const msg = String(err && err.message);
          const unique = err && (err.code === "SQLITE_CONSTRAINT_UNIQUE" || /UNIQUE constraint failed/i.test(msg));
          if (!unique || attempt === 2) throw err;
        }
      }

      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, orderCode, total });
    }

    // Customer Auth: Current session
    if (req.method === "GET" && pathname === "/api/customers/me") {
      const customer = getAuthenticatedCustomer(req);
      return sendJson(res, 200, customer ? { authenticated: true, customer } : { authenticated: false });
    }

    // Customer Auth: Register
    if (req.method === "POST" && pathname === "/api/customers/register") {
      if (tooMany(`register:${clientIp(req)}`, 10, 60 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many registrations. Please try again later." });
      }
      const body = await readJsonBody(req);
      const cut = (v, n) => String(v || "").trim().slice(0, n);
      const fullName = cut(body.fullName, 80);
      const email = cut(body.email, 120).toLowerCase();
      const phone = cut(body.phone, 20);
      const area = cut(body.area, 60);
      const address = cut(body.address, 300);
      const password = String(body.password || "");

      if (fullName.length < 2) return sendJson(res, 400, { error: "Please enter your full name." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: "Please enter a valid email address." });
      if (!isValidSriLankanPhone(phone)) return sendJson(res, 400, { error: "Please enter a valid Sri Lankan phone number." });
      const cfg = getStoredConfig();
      const areaObj = cfg.deliveryAreas.find((a) => a.name === area);
      if (!areaObj) return sendJson(res, 400, { error: "Please select a valid Kalutara delivery area." });
      if (address.length < 5) return sendJson(res, 400, { error: "Please enter your delivery address." });
      if (password.length < 6) return sendJson(res, 400, { error: "Password must be at least 6 characters." });

      const existing = db.prepare("SELECT id FROM customers WHERE email = ?").get(email);
      if (existing) {
        return sendJson(res, 409, { error: "An account with this email already exists. Please sign in." });
      }

      const now = new Date();
      const info = db
        .prepare(
          `INSERT INTO customers (full_name, email, phone, area, address, password_hash, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(fullName, email, phone, areaObj.name, address, hashPassword(password), now.toISOString());

      const token = crypto.randomBytes(24).toString("hex");
      const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      db.prepare("INSERT INTO customer_sessions (token, customer_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
        token,
        info.lastInsertRowid,
        now.toISOString(),
        expires.toISOString()
      );

      return sendJson(
        res,
        201,
        {
          ok: true,
          customer: { id: info.lastInsertRowid, fullName, email, phone, area: areaObj.name, address }
        },
        { "Set-Cookie": sessionCookie(token, 14 * 24 * 60 * 60, "sh_customer_session") }
      );
    }

    // Customer Auth: Login
    if (req.method === "POST" && pathname === "/api/customers/login") {
      if (tooMany(`custlogin:${clientIp(req)}`, 8, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Try again later." });
      }
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const row = db
        .prepare("SELECT id, full_name, email, phone, area, address, password_hash FROM customers WHERE email = ?")
        .get(email);

      if (!row || !verifyPassword(password, row.password_hash)) {
        return sendJson(res, 401, { error: "Invalid email or password." });
      }

      const token = crypto.randomBytes(24).toString("hex");
      const now = new Date();
      const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      db.prepare("INSERT INTO customer_sessions (token, customer_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
        token,
        row.id,
        now.toISOString(),
        expires.toISOString()
      );

      return sendJson(
        res,
        200,
        {
          ok: true,
          customer: {
            id: row.id,
            fullName: row.full_name,
            email: row.email,
            phone: row.phone,
            area: row.area,
            address: row.address
          }
        },
        { "Set-Cookie": sessionCookie(token, 14 * 24 * 60 * 60, "sh_customer_session") }
      );
    }

    // Customer Auth: Logout
    if (req.method === "POST" && pathname === "/api/customers/logout") {
      const cookies = parseCookies(req);
      if (cookies.sh_customer_session) {
        db.prepare("DELETE FROM customer_sessions WHERE token = ?").run(cookies.sh_customer_session);
      }
      return sendJson(
        res,
        200,
        { ok: true },
        { "Set-Cookie": sessionCookie("", 0, "sh_customer_session") }
      );
    }

    // Admin Protected: List registered customers
    if (req.method === "GET" && pathname === "/api/admin/customers") {
      if (!isAdminAuthenticated(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }
      const customers = db
        .prepare("SELECT id, full_name, email, phone, area, address, created_at FROM customers ORDER BY id DESC")
        .all();
      return sendJson(res, 200, { customers });
    }

    // Admin Auth: Check session
    if (req.method === "GET" && pathname === "/api/admin/me") {
      const admin = getAuthenticatedAdmin(req);
      const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM admin_users").get();
      const needsSetup = countRow.cnt === 0 && !ADMIN_PASSWORD;
      return sendJson(res, 200, {
        authenticated: Boolean(admin),
        needsSetup,
        admin: admin || null
      });
    }

    // Admin Auth: Create Admin Account (allowed for first-time setup or by signed-in admin)
    if (req.method === "POST" && pathname === "/api/admin/register") {
      const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM admin_users").get();
      const authedAdmin = getAuthenticatedAdmin(req);
      if (countRow.cnt > 0 && !authedAdmin) {
        return sendJson(res, 403, { error: "Admin account already exists. Please sign in first." });
      }
      if (tooMany(`adminreg:${clientIp(req)}`, 5, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many attempts. Try again later." });
      }
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim().slice(0, 80);
      const email = String(body.email || "").trim().toLowerCase().slice(0, 120);
      const password = String(body.password || "");
      const role = String(body.role || "Owner").trim().slice(0, 40) || "Owner";

      if (name.length < 2) return sendJson(res, 400, { error: "Please enter the admin name." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: "Please enter a valid email address." });
      if (password.length < 10) return sendJson(res, 400, { error: "Admin password must be at least 10 characters." });

      const existing = db.prepare("SELECT id FROM admin_users WHERE email = ?").get(email);
      if (existing) {
        return sendJson(res, 409, { error: "An admin account with this email already exists." });
      }

      const now = new Date();
      const info = db
        .prepare("INSERT INTO admin_users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(name, email, hashPassword(password), role, now.toISOString());

      // If first-time setup, auto sign in
      if (!authedAdmin) {
        const token = crypto.randomBytes(24).toString("hex");
        const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        db.prepare("INSERT INTO admin_sessions (token, admin_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
          token,
          info.lastInsertRowid,
          now.toISOString(),
          expires.toISOString()
        );
        return sendJson(
          res,
          201,
          { ok: true, admin: { id: info.lastInsertRowid, name, email, role } },
          { "Set-Cookie": sessionCookie(token, 7 * 24 * 60 * 60) }
        );
      }

      return sendJson(res, 201, { ok: true, admin: { id: info.lastInsertRowid, name, email, role } });
    }

    // Admin Auth: Login
    if (req.method === "POST" && pathname === "/api/admin/login") {
      const body = await readJsonBody(req);
      if (tooMany(`login:${clientIp(req)}`, 5, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Try again later." });
      }
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      let adminId = 0;
      let valid = false;

      if (email) {
        const row = db.prepare("SELECT id, password_hash FROM admin_users WHERE email = ?").get(email);
        if (row && verifyPassword(password, row.password_hash)) {
          valid = true;
          adminId = row.id;
        }
      }
      if (!valid && passwordMatches(password)) {
        valid = true;
        adminId = 0;
      }

      if (!valid) {
        return sendJson(res, 401, { error: "Invalid admin email or password." });
      }
      const token = crypto.randomBytes(24).toString("hex");
      const now = new Date();
      const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      db.prepare("INSERT INTO admin_sessions (token, admin_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
        token,
        adminId,
        now.toISOString(),
        expires.toISOString()
      );
      return sendJson(
        res,
        200,
        { ok: true },
        {
          "Set-Cookie": sessionCookie(token, 7 * 24 * 60 * 60)
        }
      );
    }

    // Admin Protected: List / Delete admin users
    if (req.method === "GET" && pathname === "/api/admin/users") {
      if (!isAdminAuthenticated(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }
      const users = db.prepare("SELECT id, name, email, role, created_at FROM admin_users ORDER BY id ASC").all();
      return sendJson(res, 200, { users });
    }

    const adminUserMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
    if (adminUserMatch && req.method === "DELETE") {
      const current = getAuthenticatedAdmin(req);
      if (!current) return sendJson(res, 401, { error: "Unauthorized" });
      const targetId = Number(adminUserMatch[1]);
      if (current.id === targetId) {
        return sendJson(res, 400, { error: "You cannot delete your own active account." });
      }
      db.prepare("DELETE FROM admin_users WHERE id = ?").run(targetId);
      db.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").run(targetId);
      return sendJson(res, 200, { ok: true });
    }

    // Admin Auth: Logout
    if (req.method === "POST" && pathname === "/api/admin/logout") {
      const cookies = parseCookies(req);
      if (cookies.sh_admin_session) {
        db.prepare("DELETE FROM admin_sessions WHERE token = ?").run(cookies.sh_admin_session);
      }
      return sendJson(
        res,
        200,
        { ok: true },
        { "Set-Cookie": sessionCookie("", 0) }
      );
    }

    // Admin Protected: Update config
    if (req.method === "PUT" && pathname === "/api/admin/config") {
      if (!isAdminAuthenticated(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }
      const body = await readJsonBody(req);
      if (!body || !body.business || !Array.isArray(body.flavours)) {
        return sendJson(res, 400, { error: "Invalid configuration object." });
      }
      db.prepare("INSERT OR REPLACE INTO site_config (key, value, updated_at) VALUES ('main', ?, ?)").run(
        JSON.stringify(body),
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    // Admin Protected: List orders
    if (req.method === "GET" && pathname === "/api/admin/orders") {
      if (!isAdminAuthenticated(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }
      const statusFilter = url.searchParams.get("status");
      const rows = statusFilter && statusFilter !== "All"
        ? db.prepare("SELECT * FROM orders WHERE status = ? ORDER BY id DESC").all(statusFilter)
        : db.prepare("SELECT * FROM orders ORDER BY id DESC").all();

      const orders = rows.map((r) => ({
        ...r,
        slices: JSON.parse(r.slices_json || "[]")
      }));
      return sendJson(res, 200, { orders });
    }

    // Admin Protected: Update order status
    const orderMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)$/);
    if (orderMatch) {
      if (!isAdminAuthenticated(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }
      const orderId = Number(orderMatch[1]);
      if (req.method === "PATCH") {
        const body = await readJsonBody(req);
        const allowed = ["Pending", "Confirmed", "Baking", "Out for Delivery", "Delivered", "Cancelled"];
        if (!allowed.includes(body.status)) {
          return sendJson(res, 400, { error: "Invalid status." });
        }
        db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(body.status, orderId);
        return sendJson(res, 200, { ok: true });
      }
      if (req.method === "DELETE") {
        db.prepare("DELETE FROM orders WHERE id = ?").run(orderId);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Static files
    if (req.method === "GET" || req.method === "HEAD") {
      return serveStaticFile(pathname, res);
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: "Server error" });
  }
});

server.listen(PORT, () => {
  console.log(`Slice Haven Common Server running at http://localhost:${PORT}`);
  console.log(`- Customer Website & Accounts : http://localhost:${PORT}/account.html`);
  console.log(`- Admin Panel & Accounts      : http://localhost:${PORT}/admin.html`);
  console.log(`- Shared SQLite Database      : ${DB_PATH}`);
});
