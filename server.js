"use strict";
/* SutaERP — Garment Factory ERP (portfolio demo). All data is fictional and
   lives in memory; it resets on restart. Original code. */
const express = require("express");
const crypto = require("crypto");
const path = require("path");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const SECRET = process.env.JWT_SECRET || "sutaerp-demo-secret";
const hash = (pw) => crypto.createHash("sha256").update("suta$" + pw).digest("hex");
const today = () => new Date().toISOString().slice(0, 10);
const dAdd = (base, days) => { const d = new Date(base); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const uid = (p) => p + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
const r2 = (n) => Math.round(n * 100) / 100;

/* ---------------- Seed data ---------------- */
const FIRST = ["Rahim","Karim","Fatema","Ayesha","Sumon","Nasrin","Hasan","Rina","Arif","Sharmin","Jamal","Mitu","Rubel","Shilpi","Tania","Imran","Farhana","Sagor","Lucky","Biplob","Roksana","Mamun","Champa","Naim","Priya","Selim","Anita","Rasel","Kakoli","Firoz","Munni","Shakib","Dipa","Harun","Sonia","Uzzal","Rekha","Nabil","Taslima","Parvez"];
const LAST = ["Uddin","Akter","Hossain","Begum","Islam","Khatun","Ahmed","Sultana","Mia","Rahman"];
const DEPTS = ["Sewing","Cutting","Finishing","Quality","Merchandising","HR & Admin","Store","Accounts"];
const DESIG = { Sewing:["Sewing Operator","Line Supervisor","Helper"], Cutting:["Cutting Master","Cutter"], Finishing:["Finishing Operator","Iron Man","Packer"], Quality:["QC Inspector","Quality Manager"], Merchandising:["Merchandiser","Senior Merchandiser"], "HR & Admin":["HR Officer","Admin Officer"], Store:["Store Keeper","Store Officer"], Accounts:["Accounts Officer","Cashier"] };

function seed() {
  const t = today();
  const employees = FIRST.map((f, i) => {
    const dept = DEPTS[i % DEPTS.length];
    const desig = DESIG[dept][i % DESIG[dept].length];
    const grade = ["Grade 1","Grade 2","Grade 3","Grade 4","Grade 5","Staff"][i % 6];
    const basic = grade === "Staff" ? 28000 + (i % 5) * 4000 : 9000 + (5 - (i % 5)) * 1200;
    return { id: "EMP-" + String(1001 + i), name: f + " " + LAST[i % LAST.length], dept, designation: desig, grade,
      basic, allowance: Math.round(basic * 0.45), line: dept === "Sewing" ? "Line " + (1 + (i % 3)) : "—",
      phone: "01" + (700000000 + i * 137913) % 1000000000, joined: dAdd(t, -300 - i * 17), status: "Active" };
  });
  const buyers = [
    { id: "BUY-01", name: "NordWear GmbH", country: "Germany", contact: "buyer@nordwear.example" },
    { id: "BUY-02", name: "Maple Apparel Inc.", country: "Canada", contact: "sourcing@maple.example" },
    { id: "BUY-03", name: "BritStyle Ltd", country: "United Kingdom", contact: "orders@britstyle.example" },
    { id: "BUY-04", name: "Sakura Trading", country: "Japan", contact: "import@sakura.example" },
  ];
  const stages = ["Confirmed","Fabric","Cutting","Sewing","Finishing","Shipped"];
  const orders = [
    { id: "PO-2401", buyerId: "BUY-01", style: "NW-SS26-114 Men's Polo", item: "Pique Polo", qty: 24000, price: 4.85, shipDate: dAdd(t, 6), stage: "Sewing", produced: 16800 },
    { id: "PO-2402", buyerId: "BUY-02", style: "MA-FW26-208 Hoodie", item: "Fleece Hoodie", qty: 12000, price: 9.40, shipDate: dAdd(t, 3), stage: "Finishing", produced: 11400 },
    { id: "PO-2403", buyerId: "BUY-03", style: "BS-SS26-077 Tee", item: "Basic T-Shirt", qty: 50000, price: 2.65, shipDate: dAdd(t, 14), stage: "Cutting", produced: 6200 },
    { id: "PO-2404", buyerId: "BUY-04", style: "SK-AW26-031 Shirt", item: "Oxford Shirt", qty: 8000, price: 7.20, shipDate: dAdd(t, 21), stage: "Fabric", produced: 0 },
    { id: "PO-2405", buyerId: "BUY-01", style: "NW-SS26-119 Shorts", item: "Twill Shorts", qty: 18000, price: 5.10, shipDate: dAdd(t, -2), stage: "Shipped", produced: 18000 },
    { id: "PO-2406", buyerId: "BUY-03", style: "BS-SS26-082 Dress", item: "Knit Dress", qty: 9500, price: 8.75, shipDate: dAdd(t, 28), stage: "Confirmed", produced: 0 },
  ];
  const production = [];
  for (let d = 6; d >= 0; d--) for (let l = 1; l <= 3; l++) {
    const target = [1100, 950, 800][l - 1];
    const achieved = Math.round(target * (0.78 + ((d * 7 + l * 13) % 20) / 100));
    production.push({ id: uid("PRD"), date: dAdd(t, -d), line: "Line " + l, orderId: orders[l - 1].id,
      target, achieved, defects: Math.round(achieved * 0.018), smv: [12.5, 18.2, 9.8][l - 1], workers: [32, 28, 24][l - 1], hours: 8 });
  }
  const attendance = [];
  for (let d = 2; d >= 0; d--) employees.forEach((e, i) => {
    const absent = (i + d * 3) % 17 === 0;
    attendance.push({ id: uid("ATT"), date: dAdd(t, -d), empId: e.id, shift: i % 5 === 0 ? "B (14:00-22:00)" : "A (08:00-17:00)",
      status: absent ? "Absent" : (i + d) % 23 === 0 ? "Late" : "Present", otHours: absent ? 0 : (i + d) % 4 === 0 ? 2 : (i % 3 === 0 ? 1 : 0) });
  });
  const items = [
    { id: "ITM-01", name: "Pique Fabric 220 GSM", type: "Fabric", unit: "kg", stock: 4200, reorder: 1500, supplier: "Delta Textiles Ltd" },
    { id: "ITM-02", name: "Fleece Fabric 300 GSM", type: "Fabric", unit: "kg", stock: 980, reorder: 1200, supplier: "Delta Textiles Ltd" },
    { id: "ITM-03", name: "Single Jersey 160 GSM", type: "Fabric", unit: "kg", stock: 8600, reorder: 2000, supplier: "Padma Knit Composite" },
    { id: "ITM-04", name: "Oxford Fabric", type: "Fabric", unit: "yds", stock: 3400, reorder: 1000, supplier: "Padma Knit Composite" },
    { id: "ITM-05", name: "Sewing Thread (Cone)", type: "Accessories", unit: "pcs", stock: 2600, reorder: 800, supplier: "Trims & Co" },
    { id: "ITM-06", name: "Buttons 18L", type: "Accessories", unit: "gross", stock: 420, reorder: 500, supplier: "Trims & Co" },
    { id: "ITM-07", name: "Zipper 20cm", type: "Accessories", unit: "pcs", stock: 15000, reorder: 4000, supplier: "Trims & Co" },
    { id: "ITM-08", name: "Poly Bag + Carton Set", type: "Packing", unit: "pcs", stock: 22000, reorder: 6000, supplier: "PackPro BD" },
    { id: "ITM-09", name: "Woven Label", type: "Accessories", unit: "pcs", stock: 31000, reorder: 8000, supplier: "Trims & Co" },
    { id: "ITM-10", name: "Elastic Tape 2.5cm", type: "Accessories", unit: "yds", stock: 640, reorder: 900, supplier: "Trims & Co" },
  ];
  return {
    users: [
      { id: "USR-1", name: "Admin", email: "admin@sutaerp.app", role: "Admin", pass: hash("Admin@123") },
      { id: "USR-2", name: "Production Manager", email: "manager@sutaerp.app", role: "Manager", pass: hash("Manager@123") },
      { id: "USR-3", name: "Line Supervisor", email: "staff@sutaerp.app", role: "Staff", pass: hash("Staff@123") },
    ],
    employees, buyers, orders, production, attendance, items, stages,
    leaves: [
      { id: "LV-101", empId: "EMP-1003", type: "Casual", from: dAdd(t, 2), to: dAdd(t, 3), reason: "Family program", status: "Pending" },
      { id: "LV-102", empId: "EMP-1010", type: "Sick", from: dAdd(t, -1), to: dAdd(t, -1), reason: "Fever", status: "Approved" },
      { id: "LV-103", empId: "EMP-1017", type: "Earned", from: dAdd(t, 7), to: dAdd(t, 11), reason: "Village visit", status: "Pending" },
    ],
    stockMoves: [
      { id: "SM-501", date: dAdd(t, -1), itemId: "ITM-01", kind: "Issue", qty: 850, ref: "PO-2401 / Line 1", by: "Store Keeper", status: "Approved" },
      { id: "SM-502", date: dAdd(t, -2), itemId: "ITM-03", kind: "Purchase", qty: 3000, ref: "Padma Knit Composite", by: "Store Officer", status: "Approved" },
      { id: "SM-503", date: t, itemId: "ITM-02", kind: "Issue", qty: 1400, ref: "PO-2402 / Line 2", by: "Line Supervisor", status: "Pending" },
    ],
    shipments: [
      { id: "SHP-301", orderId: "PO-2405", date: dAdd(t, -2), cartons: 720, pcs: 18000, value: 91800, vessel: "MV Bengal Star", status: "Shipped" },
      { id: "SHP-302", orderId: "PO-2402", date: dAdd(t, 3), cartons: 480, pcs: 12000, value: 112800, vessel: "—", status: "Packing" },
      { id: "SHP-303", orderId: "PO-2401", date: dAdd(t, 6), cartons: 960, pcs: 24000, value: 116400, vessel: "—", status: "Planned" },
    ],
    compliance: [
      { id: "CMP-01", item: "Fire extinguisher refill & inspection", category: "Fire Safety", due: dAdd(t, 12), status: "Due Soon", owner: "Admin Officer" },
      { id: "CMP-02", item: "Buyer social audit (NordWear)", category: "Audit", due: dAdd(t, 20), status: "Scheduled", owner: "HR Officer" },
      { id: "CMP-03", item: "Boiler license renewal", category: "Certificate", due: dAdd(t, -4), status: "Overdue", owner: "Admin Officer" },
      { id: "CMP-04", item: "Effluent treatment plant test", category: "Environment", due: dAdd(t, 9), status: "Due Soon", owner: "Quality Manager" },
      { id: "CMP-05", item: "Fire drill (all lines)", category: "Fire Safety", due: dAdd(t, -10), status: "Completed", owner: "HR Officer" },
      { id: "CMP-06", item: "Trade license renewal", category: "Certificate", due: dAdd(t, 45), status: "Scheduled", owner: "Accounts Officer" },
    ],
    vouchers: [
      { id: "VCH-701", date: dAdd(t, -1), type: "Expense", head: "Electricity (DESCO)", amount: 184500, note: "Monthly bill" },
      { id: "VCH-702", date: dAdd(t, -2), type: "Receipt", head: "NordWear GmbH (PO-2405)", amount: 4590000, note: "TT received 50%" },
      { id: "VCH-703", date: dAdd(t, -3), type: "Expense", head: "Fabric purchase — Padma Knit", amount: 1240000, note: "Single jersey 3000 kg" },
      { id: "VCH-704", date: t, type: "Expense", head: "Transport & C&F", amount: 96500, note: "Chattogram port" },
    ],
    payrolls: [], // {id, month, status, rows:[{empId,basic,allowance,otHours,otPay,absentDays,deduction,net}]}
    approvals: [], audit: [],
  };
}
let db = seed();
function audit(user, action, detail) { db.audit.unshift({ id: uid("AUD"), at: new Date().toISOString(), user: user ? user.email : "system", role: user ? user.role : "-", action, detail }); db.audit = db.audit.slice(0, 300); }
audit(null, "Seed", "Demo data loaded (fictional)");

/* ---------------- Auth (simple JWT) ---------------- */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function sign(user) {
  const head = b64({ alg: "HS256", typ: "JWT" });
  const body = b64({ sub: user.id, email: user.email, role: user.role, name: user.name, exp: Date.now() + 8 * 3600e3 });
  const sig = crypto.createHmac("sha256", SECRET).update(head + "." + body).digest("base64url");
  return head + "." + body + "." + sig;
}
function auth(req, res, next) {
  const tok = (req.headers.authorization || "").replace("Bearer ", "");
  try {
    const [h, b, s] = tok.split(".");
    if (crypto.createHmac("sha256", SECRET).update(h + "." + b).digest("base64url") !== s) throw 0;
    const p = JSON.parse(Buffer.from(b, "base64url").toString());
    if (p.exp < Date.now()) throw 0;
    req.user = p; next();
  } catch { res.status(401).json({ error: "Please log in again" }); }
}
const need = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Your role (" + req.user.role + ") cannot do this" });
const empName = (id) => (db.employees.find(e => e.id === id) || {}).name || id;
const buyerName = (id) => (db.buyers.find(b => b.id === id) || {}).name || id;
const itemName = (id) => (db.items.find(i => i.id === id) || {}).name || id;
const efficiency = (p) => p.workers && p.hours ? r2((p.achieved * p.smv) / (p.workers * p.hours * 60) * 100) : 0;

app.get("/health", (req, res) => res.json({ ok: true, app: "SutaERP" }));
app.post("/api/login", (req, res) => {
  const { email, password } = req.body || {};
  const u = db.users.find(x => x.email === String(email || "").toLowerCase().trim());
  if (!u || u.pass !== hash(String(password || ""))) return res.status(401).json({ error: "Invalid email or password" });
  audit(u, "Login", u.role + " logged in");
  res.json({ token: sign(u), user: { name: u.name, email: u.email, role: u.role } });
});
app.use("/api", auth);
app.post("/api/reset", need("Admin", "Manager"), (req, res) => { db = seed(); audit(req.user, "Reset", "Demo data reset"); res.json({ ok: true }); });

/* ---------------- Dashboard ---------------- */
app.get("/api/dashboard", (req, res) => {
  const t = today();
  const todays = db.production.filter(p => p.date === t);
  const last7 = [...new Set(db.production.map(p => p.date))].sort().slice(-7);
  const attToday = db.attendance.filter(a => a.date === t);
  res.json({
    kpis: {
      activeOrders: db.orders.filter(o => o.stage !== "Shipped").length,
      todayPcs: todays.reduce((s, p) => s + p.achieved, 0),
      avgEfficiency: todays.length ? r2(todays.reduce((s, p) => s + efficiency(p), 0) / todays.length) : 0,
      shipmentDueWeek: db.orders.filter(o => o.stage !== "Shipped" && o.shipDate >= t && o.shipDate <= dAdd(t, 7)).length,
      present: attToday.filter(a => a.status !== "Absent").length, totalEmp: db.employees.length,
      exportValue: db.orders.filter(o => o.stage !== "Shipped").reduce((s, o) => s + o.qty * o.price, 0),
    },
    chart: { labels: last7, lines: [1, 2, 3].map(l => ({ line: "Line " + l, data: last7.map(d => { const p = db.production.find(x => x.date === d && x.line === "Line " + l); return p ? p.achieved : 0; }) })) },
    stages: db.stages.map(s => ({ stage: s, count: db.orders.filter(o => o.stage === s).length })),
    upcoming: db.orders.filter(o => o.stage !== "Shipped").sort((a, b) => a.shipDate.localeCompare(b.shipDate))
      .map(o => ({ ...o, buyer: buyerName(o.buyerId), progress: Math.round(o.produced / o.qty * 100), daysLeft: Math.round((new Date(o.shipDate) - new Date(t)) / 864e5) })),
    lowStock: db.items.filter(i => i.stock <= i.reorder),
    overdueCompliance: db.compliance.filter(c => c.status === "Overdue" || c.status === "Due Soon"),
  });
});

/* ---------------- Employees / HR ---------------- */
app.get("/api/employees", (req, res) => {
  const q = String(req.query.q || "").toLowerCase(), dept = req.query.dept || "";
  res.json(db.employees.filter(e => (!dept || e.dept === dept) && (!q || (e.name + e.id + e.designation).toLowerCase().includes(q))));
});
app.post("/api/employees", need("Admin", "Manager"), (req, res) => {
  const b = req.body || {}; if (!b.name || !b.dept) return res.status(400).json({ error: "Name and department required" });
  const e = { id: "EMP-" + (1001 + db.employees.length + Math.floor(Math.random() * 90)), name: b.name, dept: b.dept,
    designation: b.designation || "Operator", grade: b.grade || "Grade 3", basic: +b.basic || 12000,
    allowance: Math.round((+b.basic || 12000) * 0.45), line: b.line || "—", phone: b.phone || "", joined: today(), status: "Active" };
  db.employees.unshift(e); audit(req.user, "Employee add", e.id + " " + e.name); res.status(201).json(e);
});
app.put("/api/employees/:id", need("Admin", "Manager"), (req, res) => {
  const e = db.employees.find(x => x.id === req.params.id); if (!e) return res.status(404).json({ error: "Not found" });
  Object.assign(e, { name: req.body.name ?? e.name, dept: req.body.dept ?? e.dept, designation: req.body.designation ?? e.designation,
    grade: req.body.grade ?? e.grade, basic: +req.body.basic || e.basic, status: req.body.status ?? e.status });
  e.allowance = Math.round(e.basic * 0.45); audit(req.user, "Employee update", e.id); res.json(e);
});
app.delete("/api/employees/:id", need("Admin"), (req, res) => {
  db.employees = db.employees.filter(x => x.id !== req.params.id); audit(req.user, "Employee delete", req.params.id); res.json({ ok: true });
});

/* Attendance */
app.get("/api/attendance", (req, res) => {
  const date = req.query.date || today();
  res.json(db.attendance.filter(a => a.date === date).map(a => ({ ...a, name: empName(a.empId), dept: (db.employees.find(e => e.id === a.empId) || {}).dept || "" })));
});
app.post("/api/attendance", need("Admin", "Manager", "Staff"), (req, res) => {
  const { empId, date, status, otHours, shift } = req.body || {};
  if (!db.employees.find(e => e.id === empId)) return res.status(400).json({ error: "Unknown employee" });
  const d = date || today();
  let a = db.attendance.find(x => x.empId === empId && x.date === d);
  if (a) Object.assign(a, { status: status || a.status, otHours: +otHours || 0, shift: shift || a.shift });
  else { a = { id: uid("ATT"), date: d, empId, shift: shift || "A (08:00-17:00)", status: status || "Present", otHours: +otHours || 0 }; db.attendance.push(a); }
  audit(req.user, "Attendance", empId + " " + a.status + " OT " + a.otHours + "h"); res.json(a);
});
app.get("/api/attendance/summary", (req, res) => {
  const month = req.query.month || today().slice(0, 7);
  res.json(db.employees.map(e => {
    const rows = db.attendance.filter(a => a.empId === e.id && a.date.startsWith(month));
    return { empId: e.id, name: e.name, dept: e.dept, present: rows.filter(r => r.status !== "Absent").length,
      absent: rows.filter(r => r.status === "Absent").length, late: rows.filter(r => r.status === "Late").length,
      otHours: rows.reduce((s, r) => s + r.otHours, 0) };
  }));
});

/* Leave */
app.get("/api/leaves", (req, res) => res.json(db.leaves.map(l => ({ ...l, name: empName(l.empId) }))));
app.post("/api/leaves", (req, res) => {
  const b = req.body || {}; if (!b.empId || !b.from || !b.to) return res.status(400).json({ error: "Employee and dates required" });
  const l = { id: uid("LV"), empId: b.empId, type: b.type || "Casual", from: b.from, to: b.to, reason: b.reason || "", status: "Pending" };
  db.leaves.unshift(l); audit(req.user, "Leave apply", l.id + " " + empName(l.empId)); res.status(201).json(l);
});
app.post("/api/leaves/:id/decide", need("Admin", "Manager"), (req, res) => {
  const l = db.leaves.find(x => x.id === req.params.id); if (!l) return res.status(404).json({ error: "Not found" });
  l.status = req.body.approve ? "Approved" : "Rejected"; audit(req.user, "Leave " + l.status, l.id); res.json(l);
});

/* ---------------- Payroll ---------------- */
function processPayroll(month) {
  const rows = db.employees.filter(e => e.status === "Active").map(e => {
    const att = db.attendance.filter(a => a.empId === e.id && a.date.startsWith(month));
    const otHours = att.reduce((s, a) => s + a.otHours, 0);
    const absentDays = att.filter(a => a.status === "Absent").length;
    const otRate = (e.basic / 208) * 2; // hourly basic x2 (BD labour practice)
    const otPay = Math.round(otHours * otRate);
    const deduction = Math.round(absentDays * (e.basic / 30));
    return { empId: e.id, name: e.name, dept: e.dept, grade: e.grade, basic: e.basic, allowance: e.allowance,
      otHours, otPay, absentDays, deduction, net: e.basic + e.allowance + otPay - deduction };
  });
  return { id: uid("PAY"), month, status: "Pending Approval", rows, total: rows.reduce((s, r) => s + r.net, 0), createdAt: new Date().toISOString() };
}
app.get("/api/payrolls", (req, res) => res.json(db.payrolls.map(p => ({ id: p.id, month: p.month, status: p.status, total: p.total, count: p.rows.length }))));
app.post("/api/payroll/process", need("Admin", "Manager"), (req, res) => {
  const month = (req.body || {}).month || today().slice(0, 7);
  db.payrolls = db.payrolls.filter(p => !(p.month === month && p.status !== "Finalized"));
  const p = processPayroll(month); db.payrolls.unshift(p);
  audit(req.user, "Payroll process", month + " total ৳" + p.total); res.status(201).json(p);
});
app.get("/api/payroll/:id", (req, res) => { const p = db.payrolls.find(x => x.id === req.params.id); p ? res.json(p) : res.status(404).json({ error: "Not found" }); });
app.post("/api/payroll/:id/decide", need("Admin"), (req, res) => {
  const p = db.payrolls.find(x => x.id === req.params.id); if (!p) return res.status(404).json({ error: "Not found" });
  p.status = req.body.approve ? "Finalized" : "Rejected"; audit(req.user, "Payroll " + p.status, p.month); res.json(p);
});

/* ---------------- Orders / Merchandising ---------------- */
app.get("/api/buyers", (req, res) => res.json(db.buyers));
app.get("/api/orders", (req, res) => {
  const q = String(req.query.q || "").toLowerCase(), stage = req.query.stage || "";
  res.json(db.orders.filter(o => (!stage || o.stage === stage) && (!q || (o.id + o.style + buyerName(o.buyerId)).toLowerCase().includes(q)))
    .map(o => ({ ...o, buyer: buyerName(o.buyerId), progress: Math.round(o.produced / o.qty * 100), value: r2(o.qty * o.price) })));
});
app.post("/api/orders", need("Admin", "Manager"), (req, res) => {
  const b = req.body || {}; if (!b.style || !b.qty) return res.status(400).json({ error: "Style and quantity required" });
  const o = { id: "PO-" + (2407 + db.orders.length), buyerId: b.buyerId || "BUY-01", style: b.style, item: b.item || "Garment",
    qty: +b.qty, price: +b.price || 3, shipDate: b.shipDate || dAdd(today(), 30), stage: "Confirmed", produced: 0 };
  db.orders.unshift(o); audit(req.user, "Order create", o.id + " " + o.style); res.status(201).json(o);
});
app.post("/api/orders/:id/advance", need("Admin", "Manager"), (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id); if (!o) return res.status(404).json({ error: "Not found" });
  const i = db.stages.indexOf(o.stage);
  if (i >= db.stages.length - 1) return res.status(400).json({ error: "Order already shipped" });
  o.stage = db.stages[i + 1];
  if (o.stage === "Shipped") o.produced = o.qty;
  audit(req.user, "Order stage", o.id + " → " + o.stage); res.json({ ...o, buyer: buyerName(o.buyerId), progress: Math.round(o.produced / o.qty * 100) });
});

/* ---------------- Production ---------------- */
app.get("/api/production", (req, res) => {
  const date = req.query.date || "";
  res.json(db.production.filter(p => !date || p.date === date)
    .map(p => ({ ...p, efficiency: efficiency(p), achievePct: Math.round(p.achieved / p.target * 100), defectPct: p.achieved ? r2(p.defects / p.achieved * 100) : 0 }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.line.localeCompare(b.line)));
});
app.post("/api/production", (req, res) => {
  const b = req.body || {}; if (!b.line || !b.target) return res.status(400).json({ error: "Line and target required" });
  const p = { id: uid("PRD"), date: b.date || today(), line: b.line, orderId: b.orderId || "PO-2401",
    target: +b.target, achieved: +b.achieved || 0, defects: +b.defects || 0, smv: +b.smv || 12, workers: +b.workers || 28, hours: +b.hours || 8 };
  db.production.push(p);
  const o = db.orders.find(x => x.id === p.orderId); if (o && o.stage !== "Shipped") o.produced = Math.min(o.qty, o.produced + p.achieved);
  audit(req.user, "Production entry", p.line + " " + p.achieved + " pcs, eff " + efficiency(p) + "%");
  res.status(201).json({ ...p, efficiency: efficiency(p) });
});

/* ---------------- Inventory ---------------- */
app.get("/api/items", (req, res) => {
  const q = String(req.query.q || "").toLowerCase();
  res.json(db.items.filter(i => !q || (i.name + i.type + i.supplier).toLowerCase().includes(q)).map(i => ({ ...i, low: i.stock <= i.reorder })));
});
app.post("/api/items", need("Admin", "Manager"), (req, res) => {
  const b = req.body || {}; if (!b.name) return res.status(400).json({ error: "Item name required" });
  const i = { id: uid("ITM"), name: b.name, type: b.type || "Accessories", unit: b.unit || "pcs", stock: +b.stock || 0, reorder: +b.reorder || 100, supplier: b.supplier || "—" };
  db.items.unshift(i); audit(req.user, "Item add", i.name); res.status(201).json(i);
});
app.get("/api/stock-moves", (req, res) => res.json(db.stockMoves.map(m => ({ ...m, item: itemName(m.itemId) }))));
const ISSUE_LIMIT = 1000;
app.post("/api/stock-moves", (req, res) => {
  const b = req.body || {}; const item = db.items.find(i => i.id === b.itemId);
  if (!item || !(+b.qty > 0)) return res.status(400).json({ error: "Item and quantity required" });
  const kind = ["Issue", "Return", "Purchase"].includes(b.kind) ? b.kind : "Issue";
  const needsApproval = kind === "Issue" && +b.qty > ISSUE_LIMIT && req.user.role === "Staff";
  if (kind === "Issue" && !needsApproval && item.stock < +b.qty) return res.status(400).json({ error: "Not enough stock: " + item.stock + " " + item.unit + " available" });
  const m = { id: uid("SM"), date: today(), itemId: item.id, kind, qty: +b.qty, ref: b.ref || "—", by: req.user.name, status: needsApproval ? "Pending" : "Approved" };
  if (!needsApproval) item.stock += kind === "Issue" ? -m.qty : m.qty;
  db.stockMoves.unshift(m);
  audit(req.user, "Stock " + kind, item.name + " " + m.qty + " " + item.unit + (needsApproval ? " (pending approval)" : ""));
  res.status(201).json({ ...m, item: item.name, stock: item.stock });
});
app.post("/api/stock-moves/:id/decide", need("Admin", "Manager"), (req, res) => {
  const m = db.stockMoves.find(x => x.id === req.params.id); if (!m || m.status !== "Pending") return res.status(404).json({ error: "No pending move" });
  const item = db.items.find(i => i.id === m.itemId);
  if (req.body.approve) {
    if (m.kind === "Issue" && item.stock < m.qty) return res.status(400).json({ error: "Not enough stock to approve" });
    item.stock += m.kind === "Issue" ? -m.qty : m.qty; m.status = "Approved";
  } else m.status = "Rejected";
  audit(req.user, "Stock move " + m.status, m.id + " " + itemName(m.itemId)); res.json(m);
});

/* ---------------- Shipment / Compliance / Accounts ---------------- */
app.get("/api/shipments", (req, res) => res.json(db.shipments.map(s => { const o = db.orders.find(x => x.id === s.orderId) || {}; return { ...s, style: o.style || "", buyer: buyerName(o.buyerId) }; })));
app.post("/api/shipments", need("Admin", "Manager"), (req, res) => {
  const b = req.body || {}; const o = db.orders.find(x => x.id === b.orderId); if (!o) return res.status(400).json({ error: "Unknown order" });
  const s = { id: uid("SHP"), orderId: o.id, date: b.date || o.shipDate, cartons: +b.cartons || 0, pcs: +b.pcs || o.qty, value: r2((+b.pcs || o.qty) * o.price), vessel: b.vessel || "—", status: b.status || "Planned" };
  db.shipments.unshift(s); audit(req.user, "Shipment plan", s.id + " " + o.id); res.status(201).json(s);
});
app.get("/api/compliance", (req, res) => res.json(db.compliance.map(c => ({ ...c, daysLeft: Math.round((new Date(c.due) - new Date(today())) / 864e5) }))));
app.post("/api/compliance", need("Admin", "Manager"), (req, res) => {
  const b = req.body || {}; if (!b.item) return res.status(400).json({ error: "Checklist item required" });
  const c = { id: uid("CMP"), item: b.item, category: b.category || "Audit", due: b.due || dAdd(today(), 30), status: "Scheduled", owner: b.owner || req.user.name };
  db.compliance.unshift(c); audit(req.user, "Compliance add", c.item); res.status(201).json(c);
});
app.post("/api/compliance/:id/complete", need("Admin", "Manager"), (req, res) => {
  const c = db.compliance.find(x => x.id === req.params.id); if (!c) return res.status(404).json({ error: "Not found" });
  c.status = "Completed"; audit(req.user, "Compliance done", c.item); res.json(c);
});
app.get("/api/vouchers", (req, res) => res.json(db.vouchers));
app.post("/api/vouchers", need("Admin", "Manager"), (req, res) => {
  const b = req.body || {}; if (!b.head || !(+b.amount > 0)) return res.status(400).json({ error: "Head and amount required" });
  const v = { id: uid("VCH"), date: today(), type: b.type === "Receipt" ? "Receipt" : "Expense", head: b.head, amount: +b.amount, note: b.note || "" };
  db.vouchers.unshift(v); audit(req.user, "Voucher", v.type + " ৳" + v.amount + " " + v.head); res.status(201).json(v);
});
app.get("/api/accounts/summary", (req, res) => {
  const receipts = db.vouchers.filter(v => v.type === "Receipt").reduce((s, v) => s + v.amount, 0);
  const expenses = db.vouchers.filter(v => v.type === "Expense").reduce((s, v) => s + v.amount, 0);
  const receivable = db.orders.filter(o => o.stage === "Shipped").map(o => ({ orderId: o.id, buyer: buyerName(o.buyerId), valueUSD: r2(o.qty * o.price), dueUSD: r2(o.qty * o.price * 0.5) }));
  const payrollTotal = db.payrolls.filter(p => p.status === "Finalized").reduce((s, p) => s + p.total, 0);
  res.json({ receipts, expenses, balance: receipts - expenses, receivable, payrollTotal });
});

/* ---------------- Approvals / Audit / Reports ---------------- */
app.get("/api/approvals", need("Admin", "Manager"), (req, res) => res.json({
  leaves: db.leaves.filter(l => l.status === "Pending").map(l => ({ ...l, name: empName(l.empId) })),
  payrolls: db.payrolls.filter(p => p.status === "Pending Approval").map(p => ({ id: p.id, month: p.month, total: p.total, count: p.rows.length })),
  stockMoves: db.stockMoves.filter(m => m.status === "Pending").map(m => ({ ...m, item: itemName(m.itemId) })),
}));
app.get("/api/audit", need("Admin"), (req, res) => res.json(db.audit));
app.get("/api/reports/:kind", (req, res) => {
  const kind = req.params.kind;
  if (kind === "production") return res.json(db.production.map(p => ({ date: p.date, line: p.line, order: p.orderId, target: p.target, achieved: p.achieved, defects: p.defects, efficiency: efficiency(p) })));
  if (kind === "orders") return res.json(db.orders.map(o => ({ order: o.id, buyer: buyerName(o.buyerId), style: o.style, qty: o.qty, produced: o.produced, progress: Math.round(o.produced / o.qty * 100), stage: o.stage, shipDate: o.shipDate, valueUSD: r2(o.qty * o.price) })));
  if (kind === "payroll") { const p = db.payrolls[0]; return res.json(p ? p.rows : []); }
  res.status(404).json({ error: "Unknown report" });
});
app.get("*", (req, res) => { if (req.path.startsWith("/api/")) return res.status(404).json({ error: "Not found" }); res.sendFile(path.join(__dirname, "public", "index.html")); });

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log("SutaERP running at http://localhost:" + port));
}
module.exports = app;
