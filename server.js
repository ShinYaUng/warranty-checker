require("dotenv").config();
const path = require("path");
const express = require("express");
const session = require("express-session");
const multer = require("multer");
const xlsx = require("xlsx");
const { pool } = require("./db");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      httpOnly: true,
      sameSite: 'lax'
    }
  })
);

// static files
app.use(express.static(path.join(__dirname, "public")));

// Redirect root to check page
app.get("/", (req, res) => {
  res.redirect("/check.html");
});

function requireAdmin(req, res, next) {
  if (req.session?.admin) return next();
  return res.status(401).json({ ok: false, error: "UNAUTHORIZED" });
}

function normalizeSerial(sn) {
  if (!sn) return "";
  return String(sn).trim().toUpperCase().replace(/\s+/g, "");
}
function normalizeModelName(name) {
  return String(name || "").trim();
}
function parseYMD(value) {
  // optional, but if present must be YYYY-MM-DD
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return { error: "sold_at must be YYYY-MM-DD" };
  return s;
}
function toYMD(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** ===================== PUBLIC API ===================== **/
app.get("/api/warranty", async (req, res) => {
  const sn = normalizeSerial(req.query.sn);
  if (!sn) return res.status(400).json({ ok: false, error: "sn required" });

  const [rows] = await pool.query(
    `
    SELECT
      p.serial_number,
      m.model_name,
      m.default_warranty_days,
      p.sold_at,
      p.warranty_days_override
    FROM printers p
    JOIN models m ON m.id = p.model_id
    WHERE p.serial_number = ?
    LIMIT 1
    `,
    [sn]
  );

  if (!rows.length) return res.json({ ok: true, found: false });

  const r = rows[0];
  const near = Number(process.env.NEAR_EXPIRY_DAYS || 30);
  const warrantyDays = r.warranty_days_override ?? r.default_warranty_days;

  if (!r.sold_at) {
    return res.json({
      ok: true,
      found: true,
      data: {
        serial_number: r.serial_number,
        model_name: r.model_name,
        sold_at: null,
        warranty_days: warrantyDays,
        warranty_end: null,
        days_left: null,
        status: "NOT_STARTED",
        near_expiry_days: near
      }
    });
  }

  const soldDate = new Date(r.sold_at);
  const endDate = new Date(soldDate);
  endDate.setDate(endDate.getDate() + Number(warrantyDays));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysLeft = Math.floor((endDate.getTime() - today.getTime()) / 86400000);

  let status = "ACTIVE";
  if (daysLeft < 0) status = "EXPIRED";
  else if (daysLeft <= near) status = "NEAR_EXPIRY";

  return res.json({
    ok: true,
    found: true,
    data: {
      serial_number: r.serial_number,
      model_name: r.model_name,
      sold_at: toYMD(soldDate),  // แปลงเป็น YYYY-MM-DD
      warranty_days: warrantyDays,
      warranty_end: toYMD(endDate),
      days_left: Math.max(0, daysLeft),  // ถ้าติดลบให้เป็น 0
      status,
      near_expiry_days: near
    }
  });
});

/** ===================== ADMIN AUTH ===================== **/
app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  if (username === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
    req.session.admin = true;
    return res.json({ ok: true });
  }
  return res.status(401).json({ ok: false, error: "INVALID_CREDENTIALS" });
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

/** ===================== ADMIN STATS ===================== **/
app.get("/api/admin/stats", requireAdmin, async (req, res) => {
  const [[p]] = await pool.query(`SELECT COUNT(*) AS c FROM printers`);
  const [[m]] = await pool.query(`SELECT COUNT(*) AS c FROM models`);
  const [[c]] = await pool.query(`SELECT COUNT(*) AS c FROM customers`);
  return res.json({ ok: true, data: { printers: p.c, models: m.c, customers: c.c } });
});

/** ===================== ADMIN MODELS ===================== **/
app.get("/api/admin/models", requireAdmin, async (req, res) => {
  const [rows] = await pool.query(`SELECT * FROM models ORDER BY model_name ASC`);
  return res.json({ ok: true, data: rows });
});

app.get("/api/admin/models/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(`SELECT * FROM models WHERE id = ? LIMIT 1`, [id]);
  if (!rows.length) return res.status(404).json({ ok: false, error: "NOT_FOUND" });
  return res.json({ ok: true, data: rows[0] });
});

app.post("/api/admin/models", requireAdmin, async (req, res) => {
  const model_name = normalizeModelName(req.body.model_name);
  const default_warranty_days = Number(req.body.default_warranty_days);

  if (!model_name) return res.status(400).json({ ok: false, error: "model_name required" });
  if (!Number.isFinite(default_warranty_days) || default_warranty_days <= 0)
    return res.status(400).json({ ok: false, error: "default_warranty_days must be > 0" });

  try {
    await pool.query(
      `INSERT INTO models (model_name, default_warranty_days) VALUES (?, ?)`,
      [model_name, default_warranty_days]
    );
    return res.json({ ok: true });
  } catch {
    return res.status(400).json({ ok: false, error: "MODEL_NAME_NOT_UNIQUE" });
  }
});

app.put("/api/admin/models/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const model_name = normalizeModelName(req.body.model_name);
  const default_warranty_days = Number(req.body.default_warranty_days);

  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: "invalid id" });
  if (!model_name) return res.status(400).json({ ok: false, error: "model_name required" });
  if (!Number.isFinite(default_warranty_days) || default_warranty_days <= 0)
    return res.status(400).json({ ok: false, error: "default_warranty_days must be > 0" });

  try {
    const [r] = await pool.query(
      `UPDATE models SET model_name=?, default_warranty_days=? WHERE id=?`,
      [model_name, default_warranty_days, id]
    );
    if (r.affectedRows === 0) return res.status(404).json({ ok: false, error: "NOT_FOUND" });
    return res.json({ ok: true });
  } catch {
    return res.status(400).json({ ok: false, error: "MODEL_NAME_NOT_UNIQUE" });
  }
});

/** ===================== ADMIN CUSTOMERS ===================== **/
app.get("/api/admin/customers", requireAdmin, async (req, res) => {
  const q = String(req.query.q || "").trim();
  const like = `%${q}%`;
  const [rows] = await pool.query(
    `SELECT * FROM customers 
     WHERE (? = '' OR customer_code LIKE ? OR customer_name LIKE ? OR contact_person LIKE ?)
     ORDER BY customer_code ASC
     LIMIT 300`,
    [q, like, like, like]
  );
  return res.json({ ok: true, data: rows });
});

app.get("/api/admin/customers/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(`SELECT * FROM customers WHERE id = ? LIMIT 1`, [id]);
  if (!rows.length) return res.status(404).json({ ok: false, error: "NOT_FOUND" });
  return res.json({ ok: true, data: rows[0] });
});

app.post("/api/admin/customers", requireAdmin, async (req, res) => {
  const customer_code = String(req.body.customer_code || "").trim().toUpperCase();
  const customer_name = String(req.body.customer_name || "").trim();
  const contact_person = String(req.body.contact_person || "").trim() || null;
  const phone = String(req.body.phone || "").trim() || null;
  const email = String(req.body.email || "").trim() || null;
  const address = String(req.body.address || "").trim() || null;
  const note = String(req.body.note || "").trim() || null;

  if (!customer_code) return res.status(400).json({ ok: false, error: "customer_code required" });
  if (!customer_name) return res.status(400).json({ ok: false, error: "customer_name required" });

  try {
    await pool.query(
      `INSERT INTO customers (customer_code, customer_name, contact_person, phone, email, address, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [customer_code, customer_name, contact_person, phone, email, address, note]
    );
    return res.json({ ok: true });
  } catch {
    return res.status(400).json({ ok: false, error: "CUSTOMER_CODE_NOT_UNIQUE" });
  }
});

app.put("/api/admin/customers/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const customer_code = String(req.body.customer_code || "").trim().toUpperCase();
  const customer_name = String(req.body.customer_name || "").trim();
  const contact_person = String(req.body.contact_person || "").trim() || null;
  const phone = String(req.body.phone || "").trim() || null;
  const email = String(req.body.email || "").trim() || null;
  const address = String(req.body.address || "").trim() || null;
  const note = String(req.body.note || "").trim() || null;

  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: "invalid id" });
  if (!customer_code) return res.status(400).json({ ok: false, error: "customer_code required" });
  if (!customer_name) return res.status(400).json({ ok: false, error: "customer_name required" });

  try {
    const [r] = await pool.query(
      `UPDATE customers SET customer_code=?, customer_name=?, contact_person=?, phone=?, email=?, address=?, note=? WHERE id=?`,
      [customer_code, customer_name, contact_person, phone, email, address, note, id]
    );
    if (r.affectedRows === 0) return res.status(404).json({ ok: false, error: "NOT_FOUND" });
    return res.json({ ok: true });
  } catch {
    return res.status(400).json({ ok: false, error: "CUSTOMER_CODE_NOT_UNIQUE" });
  }
});

app.delete("/api/admin/customers/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: "invalid id" });
  
  const [r] = await pool.query(`DELETE FROM customers WHERE id=?`, [id]);
  if (r.affectedRows === 0) return res.status(404).json({ ok: false, error: "NOT_FOUND" });
  return res.json({ ok: true });
});

/** ดึงรายการเครื่องพิมพ์ของลูกค้า */
app.get("/api/admin/customers/:id/printers", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: "invalid id" });
  
  const [rows] = await pool.query(
    `
    SELECT p.id, p.serial_number, p.sold_at, p.warranty_days_override, p.note,
           m.model_name, m.default_warranty_days
    FROM printers p
    JOIN models m ON m.id = p.model_id
    WHERE p.customer_id = ?
    ORDER BY p.serial_number ASC
    `,
    [id]
  );
  
  rows.forEach(row => {
    if (row.sold_at) {
      const d = new Date(row.sold_at);
      row.sold_at = d.toISOString().split('T')[0];
    }
  });
  
  return res.json({ ok: true, data: rows });
});

/** ===================== ADMIN SERIALS ===================== **/
app.get("/api/admin/serials", requireAdmin, async (req, res) => {
  const q = String(req.query.q || "").trim();
  const like = `%${q}%`;
  const [rows] = await pool.query(
    `
    SELECT p.id, p.serial_number, p.sold_at, p.warranty_days_override, p.note, p.updated_at, p.customer_id,
           m.model_name, m.default_warranty_days, p.model_id,
           c.customer_code, c.customer_name
    FROM printers p
    JOIN models m ON m.id = p.model_id
    LEFT JOIN customers c ON c.id = p.customer_id
    WHERE (? = '' OR p.serial_number LIKE ? OR m.model_name LIKE ?)
    ORDER BY p.updated_at DESC
    LIMIT 300
    `,
    [q, like, like]
  );
  
  // แปลง sold_at เป็น YYYY-MM-DD
  rows.forEach(row => {
    if (row.sold_at) {
      const d = new Date(row.sold_at);
      row.sold_at = d.toISOString().split('T')[0];
    }
  });
  
  return res.json({ ok: true, data: rows });
});

app.post("/api/admin/serials", requireAdmin, async (req, res) => {
  const model_id = Number(req.body.model_id);
  const customer_id = req.body.customer_id ? Number(req.body.customer_id) : null;
  const serial_number = normalizeSerial(req.body.serial_number);
  const soldParsed = parseYMD(req.body.sold_at);
  const sold_at = soldParsed && soldParsed.error ? null : soldParsed;

  const overrideRaw = String(req.body.warranty_days_override || "").trim();
  const warranty_days_override = overrideRaw === "" ? null : Number(overrideRaw);
  const note = String(req.body.note || "").trim();

  if (!Number.isFinite(model_id)) return res.status(400).json({ ok: false, error: "model_id required" });
  if (!serial_number) return res.status(400).json({ ok: false, error: "serial_number required" });
  if (soldParsed && soldParsed.error) return res.status(400).json({ ok: false, error: soldParsed.error });
  if (warranty_days_override !== null && (!Number.isFinite(warranty_days_override) || warranty_days_override <= 0)) {
    return res.status(400).json({ ok: false, error: "warranty_days_override must be empty or > 0" });
  }

  try {
    await pool.query(
      `INSERT INTO printers (model_id, customer_id, serial_number, sold_at, warranty_days_override, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [model_id, customer_id, serial_number, sold_at, warranty_days_override, note]
    );
    return res.json({ ok: true });
  } catch {
    return res.status(400).json({ ok: false, error: "SERIAL_NUMBER_NOT_UNIQUE" });
  }
});

app.get("/api/admin/serials/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(
    `
    SELECT p.id, p.serial_number, p.sku_bambu, p.sku_3d, p.sold_at, p.warranty_days_override, p.note, p.model_id, p.customer_id,
           m.model_name, m.default_warranty_days
    FROM printers p
    JOIN models m ON m.id = p.model_id
    WHERE p.id=?
    LIMIT 1
    `,
    [id]
  );
  if (!rows.length) return res.status(404).json({ ok: false, error: "NOT_FOUND" });

  const printer = rows[0];
  // แปลง sold_at เป็น YYYY-MM-DD ถ้ามีค่า
  if (printer.sold_at) {
    const d = new Date(printer.sold_at);
    printer.sold_at = d.toISOString().split('T')[0];
  }

  const [models] = await pool.query(`SELECT id, model_name, default_warranty_days FROM models ORDER BY model_name ASC`);
  const [customers] = await pool.query(`SELECT id, customer_code, customer_name FROM customers ORDER BY customer_code ASC`);
  return res.json({ ok: true, data: { printer, models, customers } });
});

app.put("/api/admin/serials/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const model_id = Number(req.body.model_id);
  const customer_id = req.body.customer_id ? Number(req.body.customer_id) : null;
  const serial_number = String(req.body.serial_number || "").trim();
  const sku_bambu = String(req.body.sku_bambu || "").trim() || null;
  const sku_3d = String(req.body.sku_3d || "").trim() || null;
  const soldParsed = parseYMD(req.body.sold_at);
  const sold_at = soldParsed && soldParsed.error ? null : soldParsed;

  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: "invalid id" });
  if (!Number.isFinite(model_id)) return res.status(400).json({ ok: false, error: "model_id required" });
  if (!serial_number) return res.status(400).json({ ok: false, error: "serial_number required" });
  if (soldParsed && soldParsed.error) return res.status(400).json({ ok: false, error: soldParsed.error });

  const overrideRaw = String(req.body.warranty_days_override || "").trim();
  const warranty_days_override = overrideRaw === "" ? null : Number(overrideRaw);
  if (warranty_days_override !== null && (!Number.isFinite(warranty_days_override) || warranty_days_override <= 0)) {
    return res.status(400).json({ ok: false, error: "warranty_days_override must be empty or > 0" });
  }

  const note = String(req.body.note || "").trim();

  const [r] = await pool.query(
    `UPDATE printers SET model_id=?, customer_id=?, serial_number=?, sku_bambu=?, sku_3d=?, sold_at=?, warranty_days_override=?, note=? WHERE id=?`,
    [model_id, customer_id, serial_number, sku_bambu, sku_3d, sold_at, warranty_days_override, note, id]
  );

  if (r.affectedRows === 0) return res.status(404).json({ ok: false, error: "NOT_FOUND" });
  return res.json({ ok: true });
});

/** ===================== ADMIN IMPORT (ALL-OR-NOTHING) ===================== **/
app.post("/api/admin/import", requireAdmin, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, error: "file required" });

  let jsonRows;
  let hasHeader = false;
  try {
    const wb = xlsx.read(req.file.buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    
    // ลองอ่านด้วย header ก่อน
    const withHeader = xlsx.utils.sheet_to_json(ws, { defval: "" });
    
    // ตรวจสอบว่าแถวแรกมี header หรือไม่
    if (withHeader.length > 0 && withHeader[0].serial_number !== undefined) {
      // มี header
      jsonRows = withHeader;
      hasHeader = true;
    } else {
      // ไม่มี header ให้อ่านแบบ array of arrays แล้วแปลงเอง
      const rawData = xlsx.utils.sheet_to_json(ws, { header: 1, defval: "" });
      jsonRows = rawData.map(row => ({
        serial_number: row[0] || "",
        model_name: row[1] || "",
        sku_bambu: row[2] || "",
        sku_3d: row[3] || "",
        customer_id: row[4] || "",
        sold_at: row[5] || "",
        warranty_days_override: row[6] || "",
        note: row[7] || ""
      }));
      hasHeader = false;
    }
  } catch {
    return res.status(400).json({ ok: false, error: "invalid xlsx" });
  }

  const errors = [];
  const normalized = [];
  const seenSerialInFile = new Set();

  for (let i = 0; i < jsonRows.length; i++) {
    const rowNo = hasHeader ? i + 2 : i + 1; // ถ้ามี header แถวข้อมูลเริ่มที่ 2, ไม่มีเริ่มที่ 1
    const r = jsonRows[i];

    const serial_number = normalizeSerial(r.serial_number);
    const model_name = normalizeModelName(r.model_name);
    const sku_bambu = String(r.sku_bambu || "").trim() || null;
    const sku_3d = String(r.sku_3d || "").trim() || null;
    
    // customer_id ต้องเป็นตัวเลขเท่านั้น หรือว่างเปล่า
    const customerIdRaw = String(r.customer_id || "").trim();
    const customer_id_input = customerIdRaw === "" ? null : Number(customerIdRaw);

    const soldParsed = parseYMD(r.sold_at);
    const sold_at = soldParsed && soldParsed.error ? null : soldParsed;

    const overrideRaw = String(r.warranty_days_override || "").trim();
    const warranty_days_override = overrideRaw === "" ? null : Number(overrideRaw);

    const note = String(r.note || "").trim();

    // ฟิลด์บังคับ: serial_number, customer_id, model_name
    if (!serial_number) errors.push({ row: rowNo, field: "serial_number", reason: "required" });
    if (!model_name) errors.push({ row: rowNo, field: "model_name", reason: "required" });
    if (customer_id_input === null) {
      errors.push({ row: rowNo, field: "customer_id", reason: "required" });
    } else if (!Number.isFinite(customer_id_input)) {
      errors.push({ row: rowNo, field: "customer_id", reason: "must be valid number" });
    }

    if (serial_number) {
      if (seenSerialInFile.has(serial_number)) {
        errors.push({ row: rowNo, field: "serial_number", reason: "duplicate in file" });
      } else {
        seenSerialInFile.add(serial_number);
      }
    }

    if (soldParsed && soldParsed.error) {
      errors.push({ row: rowNo, field: "sold_at", reason: soldParsed.error });
    }

    if (warranty_days_override !== null && (!Number.isFinite(warranty_days_override) || warranty_days_override <= 0)) {
      errors.push({ row: rowNo, field: "warranty_days_override", reason: "must be empty or > 0" });
    }

    normalized.push({ rowNo, serial_number, model_name, sku_bambu, sku_3d, customer_id_input, sold_at, warranty_days_override, note });
  }

  // All-or-nothing: any errors => stop
  if (errors.length) return res.json({ ok: false, mode: "ALL_OR_NOTHING", errors });

  // model_name must exist
  const modelNames = [...new Set(normalized.map((x) => x.model_name))];
  const serials = normalized.map((x) => x.serial_number);

  const [modelRows] = await pool.query(
    `SELECT id, model_name FROM models WHERE model_name IN (${modelNames.map(() => "?").join(",")})`,
    modelNames
  );
  const modelMap = new Map(modelRows.map((m) => [m.model_name, m.id]));

  const missingModels = [];
  for (const m of modelNames) {
    if (!modelMap.has(m)) {
      missingModels.push(m);
      errors.push({ row: "-", field: "model_name", reason: `model not found: ${m}` });
    }
  }

  // If there are missing models, return them so user can add them
  if (missingModels.length > 0) {
    return res.json({ 
      ok: false, 
      mode: "ALL_OR_NOTHING", 
      errors,
      missingModels: missingModels
    });
  }
  
  // ตรวจสอบ customer_id (ถ้าไม่เจอในฐานข้อมูลให้เป็น null)
  const customerIds = [...new Set(normalized.map(x => x.customer_id_input).filter(id => id !== null))];
  const customerIdMap = new Map();
  
  if (customerIds.length > 0) {
    const [customerRows] = await pool.query(
      `SELECT id FROM customers WHERE id IN (${customerIds.map(() => "?").join(",")})`,
      customerIds
    );
    customerRows.forEach(row => {
      customerIdMap.set(row.id, row.id);
    });
  }
  
  // แปลง customer_id_input เป็น customer_id (ถ้าไม่เจอให้เป็น null)
  for (const item of normalized) {
    if (item.customer_id_input === null) {
      item.customer_id = null;
    } else {
      item.customer_id = customerIdMap.get(item.customer_id_input) || null;
    }
  }

  // serial must NOT exist in DB
  const [existRows] = await pool.query(
    `SELECT serial_number FROM printers WHERE serial_number IN (${serials.map(() => "?").join(",")})`,
    serials
  );
  const existSet = new Set(existRows.map((x) => x.serial_number));
  for (const item of normalized) {
    if (existSet.has(item.serial_number)) {
      errors.push({ row: item.rowNo, field: "serial_number", reason: "already exists in DB" });
    }
  }

  if (errors.length) return res.json({ ok: false, mode: "ALL_OR_NOTHING", errors });

  // transaction insert
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const item of normalized) {
      const model_id = modelMap.get(item.model_name);
      await conn.query(
        `INSERT INTO printers (model_id, customer_id, serial_number, sku_bambu, sku_3d, sold_at, warranty_days_override, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [model_id, item.customer_id, item.serial_number, item.sku_bambu, item.sku_3d, item.sold_at, item.warranty_days_override, item.note]
      );
    }

    await conn.commit();
    conn.release();
    return res.json({ ok: true, imported: normalized.length });
  } catch {
    await conn.rollback();
    conn.release();
    return res.status(500).json({ ok: false, error: "DB_ERROR_NO_ROWS_IMPORTED" });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Server running: http://localhost:${port}`));
