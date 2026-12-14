/**
 * Slice Haven — Lightweight Backend & SQLite Database Server
 * Zero external dependencies (uses Node.js built-in http + node:sqlite).
 *
 * Run: node server.js
 * Env: PORT=3000  ADMIN_PASSWORD=slicehaven2026
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { DatabaseSync } = require("node:sqlite");

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const DB_PATH = path.join(DATA_DIR, "slice-haven.db");
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "slicehaven2026";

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
  ".ico": "image/x-icon"
};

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

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(ROOT_DIR, safePath);

  if (!fullPath.startsWith(ROOT_DIR) || fullPath.includes(`${path.sep}data${path.sep}`)) {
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
      const body = await readJsonBody(req);
      const {
        customerName,
        phone,
        area,
        address,
        deliveryDate,
        timeSlot,
        paymentMethod,
        notes = "",
        slices = [],
        subtotal = 0,
        deliveryFee = 0,
        total = 0
      } = body;

      if (!customerName || !phone || !area || !deliveryDate || !Array.isArray(slices) || !slices.length) {
        return sendJson(res, 400, { error: "Missing required order fields." });
      }

      const orderCode = `SH-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;
      const now = new Date().toISOString();

      const info = db
        .prepare(
          `INSERT INTO orders (
            order_code, customer_name, phone, area, address,
            delivery_date, time_slot, payment_method, notes,
            slices_json, subtotal, delivery_fee, total, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
        )
        .run(
          orderCode,
          String(customerName).trim(),
          String(phone).trim(),
          String(area).trim(),
          String(address || "").trim(),
          String(deliveryDate).trim(),
          String(timeSlot || "").trim(),
          String(paymentMethod || "Cash on Delivery").trim(),
          String(notes || "").trim(),
          JSON.stringify(slices),
          Number(subtotal) || 0,
          Number(deliveryFee) || 0,
          Number(total) || 0,
          now
        );

      return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, orderCode });
    }

    // Admin Auth: Check session
    if (req.method === "GET" && pathname === "/api/admin/me") {
      return sendJson(res, 200, { authenticated: isAdminAuthenticated(req) });
    }

    // Admin Auth: Login
    if (req.method === "POST" && pathname === "/api/admin/login") {
      const body = await readJsonBody(req);
      if (String(body.password || "") !== ADMIN_PASSWORD) {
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
          "Set-Cookie": `sh_admin_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 60 * 60}`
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
        { "Set-Cookie": "sh_admin_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" }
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
