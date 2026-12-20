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

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10) {
  console.error("Set a strong ADMIN_PASSWORD environment variable (10+ characters).");
  process.exit(1);
}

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
  const a = crypto.createHash("sha256").update(String(input)).digest();
  const b = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

const hits = new Map();
function tooMany(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
function clientIp(req) {
  return (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
}

function sessionCookie(value, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `sh_admin_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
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
    return JSON.parse(row.value);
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

function isAdminAuthenticated(req) {
  const cookies = parseCookies(req);
  const token = cookies.sh_admin_session;
  if (!token) return false;
  const row = db.prepare("SELECT expires_at FROM admin_sessions WHERE token = ?").get(token);
  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM admin_sessions WHERE token = ?").run(token);
    return false;
  }
  return true;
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
    res.writeHead(200, { "Content-Type": mime });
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

    // Public: Create pre-order
    if (req.method === "POST" && pathname === "/api/orders") {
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
      if (flavours.length !== cfg.ordering.slicesPerBox || flavours.some((f) => !f)) {
        return sendJson(res, 400, { error: "Invalid slices." });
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

    // Admin Auth: Check session
    if (req.method === "GET" && pathname === "/api/admin/me") {
      return sendJson(res, 200, { authenticated: isAdminAuthenticated(req) });
    }

    // Admin Auth: Login
    if (req.method === "POST" && pathname === "/api/admin/login") {
      const body = await readJsonBody(req);
      if (tooMany(`login:${clientIp(req)}`, 5, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Try again later." });
      }
      if (!passwordMatches(body.password || "")) {
        return sendJson(res, 401, { error: "Invalid admin password." });
      }
      const token = crypto.randomBytes(24).toString("hex");
      const now = new Date();
      const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      db.prepare("INSERT INTO admin_sessions (token, created_at, expires_at) VALUES (?, ?, ?)").run(
        token,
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
  console.log(`Slice Haven server running at http://localhost:${PORT}`);
  console.log(`Admin Panel: http://localhost:${PORT}/admin.html`);
});
