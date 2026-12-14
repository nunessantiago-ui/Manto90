require("dotenv").config();
const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
fs.mkdirSync(path.join(ROOT, "sessions"), { recursive: true });
fs.mkdirSync(path.join(ROOT, "uploads"), { recursive: true });

if (!process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD) {
  console.error("Configure SESSION_SECRET e ADMIN_PASSWORD no arquivo .env antes de iniciar.");
  process.exit(1);
}

const db = new Database(path.join(ROOT, "data", "manto90.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, username TEXT UNIQUE, password_hash TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT DEFAULT 'Camisas',
    description TEXT DEFAULT '', price REAL NOT NULL DEFAULT 0, sizes TEXT DEFAULT '["P","M","G","GG"]',
    stock INTEGER DEFAULT 0, image TEXT DEFAULT '', featured INTEGER DEFAULT 0, active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer TEXT NOT NULL, phone TEXT NOT NULL,
    address TEXT DEFAULT '', items TEXT NOT NULL, total REAL NOT NULL, status TEXT DEFAULT 'Novo',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
const adminName = process.env.ADMIN_USERNAME || "admin";
const existingAdmin = db.prepare("SELECT id FROM admins WHERE username = ?").get(adminName);
if (!existingAdmin) {
  const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 12);
  db.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)").run(adminName, hash);
}

const defaults = {
  store_name: "MANTO90",
  tagline: "VISTA SEU MANTO. VIVA SUA PAIXÃO.",
  hero_title: "SUA PAIXÃO VESTE AQUI.",
  hero_text: "Encontre o manto do seu time e vista sua história.",
  announcement: "ENTREGAMOS PARA TODO O MARANHÃO",
  about_text: "A MANTO90 é feita para quem carrega o futebol no coração.",
  instagram: "https://instagram.com/manto90._",
  whatsapp: process.env.WHATSAPP_NUMBER || "",
  logo_text: "M90",
  footer_text: "MANTO90 — Vista seu manto. Viva sua paixão."
};
const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
Object.entries(defaults).forEach(([k,v]) => insertSetting.run(k, String(v)));

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  store: new SQLiteStore({ db: "sessions.sqlite", dir: path.join(ROOT, "sessions") }),
  secret: process.env.SESSION_SECRET,
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 1000*60*60*8 }
}));
app.use("/uploads", express.static(path.join(ROOT, "uploads")));
app.use(express.static(path.join(ROOT, "public")));

const requireAdmin = (req, res, next) => req.session.admin ? next() : res.status(401).json({ error: "Acesso não autorizado." });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(ROOT, "uploads")),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + Math.random().toString(36).slice(2,8) + path.extname(file.originalname).toLowerCase())
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype))
});

app.get("/api/store", (req,res) => {
  const settings = Object.fromEntries(db.prepare("SELECT key,value FROM settings").all().map(x => [x.key,x.value]));
  const products = db.prepare("SELECT * FROM products WHERE active=1 ORDER BY featured DESC, id DESC").all()
    .map(p => ({...p, sizes: JSON.parse(p.sizes || "[]")}));
  res.json({ settings, products });
});
app.post("/api/orders", (req,res) => {
  const { customer, phone, address="", items } = req.body || {};
  if (!customer || !phone || !Array.isArray(items) || !items.length) return res.status(400).json({error:"Informe nome, telefone e produtos."});
  let total = 0, clean = [];
  for (const item of items) {
    const product = db.prepare("SELECT id,name,price,stock FROM products WHERE id=? AND active=1").get(Number(item.id));
    const qty = Math.max(1, Math.min(20, Number(item.quantity)||1));
    if (!product || product.stock < qty) return res.status(400).json({error:`Estoque indisponível para ${product ? product.name : "um produto"}.`});
    total += product.price * qty;
    clean.push({id:product.id,name:product.name,quantity:qty,price:product.price,size:String(item.size||"")});
  }
  const result = db.prepare("INSERT INTO orders (customer,phone,address,items,total) VALUES (?,?,?,?,?)")
    .run(String(customer).slice(0,120),String(phone).slice(0,40),String(address).slice(0,300),JSON.stringify(clean),total);
  res.json({ ok:true, orderId:result.lastInsertRowid, total });
});
app.post("/api/admin/login", (req,res) => {
  const { username, password } = req.body || {};
  const user = db.prepare("SELECT * FROM admins WHERE username=?").get(username);
  if (!user || !bcrypt.compareSync(password || "", user.password_hash)) return res.status(401).json({error:"Usuário ou senha incorretos."});
  req.session.admin = { id:user.id, username:user.username };
  res.json({ok:true,username:user.username});
});
app.post("/api/admin/logout", requireAdmin, (req,res) => req.session.destroy(() => res.json({ok:true})));
app.get("/api/admin/me", requireAdmin, (req,res) => res.json(req.session.admin));
app.get("/api/admin/settings", requireAdmin, (req,res) => res.json(Object.fromEntries(db.prepare("SELECT key,value FROM settings").all().map(x=>[x.key,x.value]))));
app.put("/api/admin/settings", requireAdmin, (req,res) => {
  const stmt = db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const tx = db.transaction(obj => Object.entries(obj || {}).forEach(([k,v]) => stmt.run(String(k).slice(0,80),String(v).slice(0,2000))));
  tx(req.body); res.json({ok:true});
});
app.get("/api/admin/products", requireAdmin, (req,res) => res.json(db.prepare("SELECT * FROM products ORDER BY id DESC").all().map(p=>({...p,sizes:JSON.parse(p.sizes||"[]")}))));
app.post("/api/admin/upload", requireAdmin, upload.single("image"), (req,res) => {
  if (!req.file) return res.status(400).json({error:"Envie uma imagem JPG, PNG, WEBP ou GIF de até 5 MB."});
  res.json({url:"/uploads/"+req.file.filename});
});
app.post("/api/admin/products", requireAdmin, (req,res) => {
  const p=req.body||{};
  if(!p.name || !Number.isFinite(Number(p.price))) return res.status(400).json({error:"Nome e preço são obrigatórios."});
  const result=db.prepare("INSERT INTO products(name,category,description,price,sizes,stock,image,featured,active) VALUES(?,?,?,?,?,?,?,?,?)")
    .run(p.name,p.category||"Camisas",p.description||"",Number(p.price),JSON.stringify(p.sizes||["P","M","G","GG"]),Number(p.stock)||0,p.image||"",p.featured?1:0,1);
  res.json({ok:true,id:result.lastInsertRowid});
});
app.put("/api/admin/products/:id", requireAdmin, (req,res) => {
  const p=req.body||{};
  db.prepare("UPDATE products SET name=?,category=?,description=?,price=?,sizes=?,stock=?,image=?,featured=?,active=? WHERE id=?")
    .run(p.name,p.category||"Camisas",p.description||"",Number(p.price)||0,JSON.stringify(p.sizes||[]),Number(p.stock)||0,p.image||"",p.featured?1:0,p.active===false?0:1,Number(req.params.id));
  res.json({ok:true});
});
app.delete("/api/admin/products/:id", requireAdmin, (req,res) => {
  db.prepare("DELETE FROM products WHERE id=?").run(Number(req.params.id)); res.json({ok:true});
});
app.get("/api/admin/orders", requireAdmin, (req,res) => res.json(db.prepare("SELECT * FROM orders ORDER BY id DESC").all().map(o=>({...o,items:JSON.parse(o.items)}))));
app.patch("/api/admin/orders/:id", requireAdmin, (req,res) => {
  const allowed=["Novo","Em preparação","Enviado","Concluído","Cancelado"];
  if(!allowed.includes(req.body.status)) return res.status(400).json({error:"Status inválido."});
  db.prepare("UPDATE orders SET status=? WHERE id=?").run(req.body.status,Number(req.params.id)); res.json({ok:true});
});
app.post("/api/admin/password", requireAdmin, (req,res) => {
  const { currentPassword, newPassword } = req.body || {};
  const user=db.prepare("SELECT * FROM admins WHERE id=?").get(req.session.admin.id);
  if(!bcrypt.compareSync(currentPassword||"",user.password_hash)) return res.status(401).json({error:"Senha atual incorreta."});
  if(!newPassword || newPassword.length<10) return res.status(400).json({error:"A nova senha precisa ter pelo menos 10 caracteres."});
  db.prepare("UPDATE admins SET password_hash=? WHERE id=?").run(bcrypt.hashSync(newPassword,12),user.id);
  res.json({ok:true});
});

app.get("/admin", (req,res) => res.sendFile(path.join(ROOT,"public","admin.html")));
app.listen(PORT, () => console.log(`MANTO90 disponível em http://localhost:${PORT}`));
