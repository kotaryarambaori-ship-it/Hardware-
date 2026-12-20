const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false } })
  : null;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const seedProducts = [
  ["Cement","Building Materials","Cement bags for home and construction work","https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=900&q=85", "Ask for price"],
  ["TMT Steel Bars","Building Materials","Steel bars for strong construction","https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=900&q=85", "Ask for price"],
  ["Wall Paint","Paints & Finishes","Interior and exterior paint options","https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=900&q=85", "Ask for price"],
  ["PVC Pipes","Plumbing","Pipes and plumbing essentials","https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=900&q=85", "Ask for price"],
  ["Electrical Switches","Electrical","Switches, wires and electrical fittings","https://images.unsplash.com/photo-1558008258-3256797b43f3?w=900&q=85", "Ask for price"],
  ["Power Tools","Tools","Useful tools for repair and construction","https://images.unsplash.com/photo-1504148455328-c376907d081c?w=900&q=85", "Ask for price"],
  ["Door Hardware","Fittings","Handles, hinges, locks and fittings","https://images.unsplash.com/photo-1558008258-3256797b43f3?w=900&q=85", "Ask for price"],
  ["Roofing Sheets","Building Materials","Roofing and sheet material options","https://images.unsplash.com/photo-1511818966892-d7d671e672a2?w=900&q=85", "Ask for price"]
];

async function initDb() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
      description TEXT DEFAULT '', image TEXT DEFAULT '', price_label TEXT DEFAULT 'Ask for price',
      active BOOLEAN DEFAULT TRUE, created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS enquiries (
      id BIGSERIAL PRIMARY KEY, customer_name TEXT NOT NULL, email TEXT DEFAULT '',
      message TEXT NOT NULL, items JSONB DEFAULT '[]'::jsonb,
      status TEXT DEFAULT 'New', created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  const count = await pool.query("SELECT COUNT(*)::int AS count FROM products");
  if (count.rows[0].count === 0) {
    for (const p of seedProducts) await pool.query(
      "INSERT INTO products(name,category,description,image,price_label) VALUES($1,$2,$3,$4,$5)", p
    );
  }
}

app.get("/api/health", async (_req, res) => {
  try {
    if (!pool) return res.json({ ok: true, service: "Ashutosh Gupta Hardware Store", database: "not_configured" });
    await pool.query("SELECT 1");
    res.json({ ok: true, service: "Ashutosh Gupta Hardware Store", database: "connected" });
  } catch (e) { res.status(503).json({ ok: false, database: "error", message: "Database connection failed" }); }
});

app.get("/api/shopping-search", async (req, res) => {
  const query = String(req.query.q || "").trim().slice(0, 100);
  if (!query) return res.status(400).json({ error: "पहले सामान का नाम लिखें।" });
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "Shopping API key सेट नहीं है। Render Environment में SERPAPI_API_KEY जोड़ें।" });
  try {
    const params = new URLSearchParams({ engine: "google_shopping", q: query, api_key: apiKey, gl: "in", hl: "en", google_domain: "google.co.in" });
    const response = await fetch("https://serpapi.com/search.json?" + params.toString(), { headers: { "Accept": "application/json" }, signal: AbortSignal.timeout(20000) });
    const data = await response.json();
    if (!response.ok || data.error) { console.error("Shopping API error:", data.error || response.status); return res.status(502).json({ error: "ऑनलाइन सामान अभी नहीं मिल सका। API key या provider की सीमा जाँचें।" }); }
    const items = (data.shopping_results || []).slice(0, 24).map(item => ({ title: item.title || "Product", price: item.price || "", source: item.source || "", thumbnail: item.thumbnail || "", link: item.link || item.product_link || "", rating: item.rating || null, delivery: item.delivery || "" }));
    res.set("Cache-Control", "public, max-age=300"); res.json({ query, items });
  } catch (error) { console.error("Shopping search failed:", error.message); res.status(502).json({ error: "ऑनलाइन खोज में समस्या आई। थोड़ी देर बाद फिर कोशिश करें।" }); }
});
app.get("/api/products", async (req, res) => {
  try {
    if (!pool) return res.json(seedProducts.map((p, i) => ({ id: i + 1, name:p[0], category:p[1], description:p[2], image:p[3], price_label:p[4] })));
    const { rows } = await pool.query("SELECT id,name,category,description,image,price_label FROM products WHERE active=TRUE ORDER BY category,name");
    res.json(rows);
  } catch { res.status(500).json({ error: "Products could not be loaded" }); }
});

app.post("/api/enquiries", async (req, res) => {
  const { name, email = "", message, items = [] } = req.body || {};
  if (!String(name || "").trim() || !String(message || "").trim()) return res.status(400).json({ error: "Name and message are required." });
  if (!pool) return res.status(503).json({ error: "Online database is not configured yet. Please try again later." });
  try {
    const { rows } = await pool.query(
      "INSERT INTO enquiries(customer_name,email,message,items) VALUES($1,$2,$3,$4::jsonb) RETURNING id",
      [String(name).trim().slice(0,120), String(email).trim().slice(0,180), String(message).trim().slice(0,3000), JSON.stringify(Array.isArray(items) ? items.slice(0,50) : [])]
    );
    res.status(201).json({ ok: true, reference: rows[0].id, message: "Your enquiry has been saved." });
  } catch { res.status(500).json({ error: "Enquiry could not be saved. Please try again." }); }
});

function requireAdmin(req, res, next) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) return res.status(503).json({ error: "Admin password is not configured." });
  if (req.headers.authorization !== "Bearer " + secret) return res.status(401).json({ error: "Admin login required." });
  next();
}
app.post("/api/admin/login", (req, res) => {
  if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ error: "Set ADMIN_PASSWORD in hosting environment variables." });
  if ((req.body || {}).password !== process.env.ADMIN_PASSWORD) return res.status(401).json({ error: "Incorrect password." });
  res.json({ ok: true, token: process.env.ADMIN_PASSWORD });
});
app.get("/api/admin/enquiries", requireAdmin, async (_req, res) => {
  try { const { rows } = await pool.query("SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 200"); res.json(rows); }
  catch { res.status(500).json({ error: "Enquiries unavailable" }); }
});
app.post("/api/admin/products", requireAdmin, async (req, res) => {
  const { name, category, description = "", image = "", price_label = "Ask for price" } = req.body || {};
  if (!name || !category) return res.status(400).json({ error: "Product name and category are required." });
  try {
    const { rows } = await pool.query("INSERT INTO products(name,category,description,image,price_label) VALUES($1,$2,$3,$4,$5) RETURNING *",
      [String(name).slice(0,140),String(category).slice(0,80),String(description).slice(0,500),String(image).slice(0,1000),String(price_label).slice(0,80)]);
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: "Product could not be saved" }); }
});
app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
  try { await pool.query("UPDATE products SET active=FALSE WHERE id=$1",[Number(req.params.id)]); res.json({ok:true}); }
  catch { res.status(500).json({error:"Product could not be deleted"}); }
});
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

initDb().then(() => app.listen(PORT, () => console.log("Hardware store website listening on " + PORT)))
  .catch(err => { console.error("Database startup failed:", err.message); process.exit(1); });