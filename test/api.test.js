"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const app = require("../server");
let server, base, admin, manager, staff;
before(async () => { await new Promise(r => server = app.listen(0, r)); base = "http://127.0.0.1:" + server.address().port; });
after(() => server.close());
async function call(path, token, opts = {}) {
  const r = await fetch(base + path, { ...opts, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) } });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const login = (email, password) => call("/api/login", null, { method: "POST", body: JSON.stringify({ email, password }) });

test("health + login roles + bad password", async () => {
  assert.equal((await call("/health")).body.ok, true);
  admin = (await login("admin@sutaerp.app", "Admin@123")).body.token;
  manager = (await login("manager@sutaerp.app", "Manager@123")).body.token;
  staff = (await login("staff@sutaerp.app", "Staff@123")).body.token;
  assert.ok(admin && manager && staff);
  assert.equal((await login("admin@sutaerp.app", "wrong")).status, 401);
  assert.equal((await call("/api/employees")).status, 401);
});
test("role permissions: staff cannot add employee or see audit", async () => {
  assert.equal((await call("/api/employees", staff, { method: "POST", body: JSON.stringify({ name: "X", dept: "Sewing" }) })).status, 403);
  assert.equal((await call("/api/audit", manager)).status, 403);
  assert.equal((await call("/api/audit", admin)).status, 200);
  const add = await call("/api/employees", manager, { method: "POST", body: JSON.stringify({ name: "Test Worker", dept: "Sewing", basic: 13000 }) });
  assert.equal(add.status, 201); assert.equal(add.body.allowance, 5850);
});
test("attendance OT feeds payroll math", async () => {
  const month = new Date().toISOString().slice(0, 7);
  const emps = (await call("/api/employees", admin)).body;
  const e = emps.find(x => x.name === "Test Worker");
  await call("/api/attendance", staff, { method: "POST", body: JSON.stringify({ empId: e.id, date: month + "-05", status: "Present", otHours: 10 }) });
  await call("/api/attendance", staff, { method: "POST", body: JSON.stringify({ empId: e.id, date: month + "-06", status: "Absent", otHours: 0 }) });
  const pay = (await call("/api/payroll/process", manager, { method: "POST", body: JSON.stringify({ month }) })).body;
  const row = pay.rows.find(r => r.empId === e.id);
  const expectedOt = Math.round(10 * (13000 / 208) * 2); // 1250
  const expectedDed = Math.round(13000 / 30);
  assert.equal(row.otPay, expectedOt);
  assert.equal(row.deduction, expectedDed);
  assert.equal(row.net, 13000 + 5850 + expectedOt - expectedDed);
  // staff/manager cannot finalize; admin can
  assert.equal((await call(`/api/payroll/${pay.id}/decide`, manager, { method: "POST", body: JSON.stringify({ approve: true }) })).status, 403);
  const fin = await call(`/api/payroll/${pay.id}/decide`, admin, { method: "POST", body: JSON.stringify({ approve: true }) });
  assert.equal(fin.body.status, "Finalized");
});
test("production efficiency calculation", async () => {
  const r = await call("/api/production", staff, { method: "POST", body: JSON.stringify({ line: "Line 1", orderId: "PO-2401", target: 1000, achieved: 960, defects: 12, smv: 12.5, workers: 32, hours: 8 }) });
  assert.equal(r.status, 201);
  // (960*12.5)/(32*8*60)*100 = 78.125
  assert.equal(r.body.efficiency, 78.13);
});
test("order status flow advances stage by stage", async () => {
  const o = (await call("/api/orders", manager, { method: "POST", body: JSON.stringify({ style: "TEST-01 Tee", qty: 5000, price: 3 }) })).body;
  assert.equal(o.stage, "Confirmed");
  let cur = (await call(`/api/orders/${o.id}/advance`, manager, { method: "POST", body: "{}" })).body;
  assert.equal(cur.stage, "Fabric");
  for (let i = 0; i < 4; i++) cur = (await call(`/api/orders/${o.id}/advance`, manager, { method: "POST", body: "{}" })).body;
  assert.equal(cur.stage, "Shipped"); assert.equal(cur.progress, 100);
  assert.equal((await call(`/api/orders/${o.id}/advance`, manager, { method: "POST", body: "{}" })).status, 400);
  assert.equal((await call(`/api/orders/${o.id}/advance`, staff, { method: "POST", body: "{}" })).status, 403);
});
test("inventory issue reduces stock; big staff issue needs approval", async () => {
  const items = (await call("/api/items", admin)).body;
  const fabric = items.find(i => i.id === "ITM-01");
  const issue = await call("/api/stock-moves", staff, { method: "POST", body: JSON.stringify({ itemId: "ITM-01", kind: "Issue", qty: 200, ref: "PO-2401" }) });
  assert.equal(issue.body.stock, fabric.stock - 200);
  const big = await call("/api/stock-moves", staff, { method: "POST", body: JSON.stringify({ itemId: "ITM-01", kind: "Issue", qty: 1500, ref: "PO-2401" }) });
  assert.equal(big.body.status, "Pending");
  const after = (await call("/api/items", admin)).body.find(i => i.id === "ITM-01");
  assert.equal(after.stock, fabric.stock - 200); // not deducted yet
  const appr = await call("/api/approvals", manager);
  assert.ok(appr.body.stockMoves.some(m => m.id === big.body.id));
  await call(`/api/stock-moves/${big.body.id}/decide`, manager, { method: "POST", body: JSON.stringify({ approve: true }) });
  const final = (await call("/api/items", admin)).body.find(i => i.id === "ITM-01");
  assert.equal(final.stock, fabric.stock - 1700);
  assert.equal((await call("/api/stock-moves", manager, { method: "POST", body: JSON.stringify({ itemId: "ITM-01", kind: "Issue", qty: 999999 }) })).status, 400);
});
test("leave approval flow + dashboard + reports", async () => {
  const emps = (await call("/api/employees", admin)).body;
  const lv = (await call("/api/leaves", staff, { method: "POST", body: JSON.stringify({ empId: emps[0].id, type: "Casual", from: "2026-12-25", to: "2026-12-26", reason: "test" }) })).body;
  assert.equal(lv.status, "Pending");
  const decided = await call(`/api/leaves/${lv.id}/decide`, manager, { method: "POST", body: JSON.stringify({ approve: true }) });
  assert.equal(decided.body.status, "Approved");
  const dash = (await call("/api/dashboard", staff)).body;
  assert.ok(dash.kpis.activeOrders >= 1 && dash.chart.lines.length === 3);
  assert.ok((await call("/api/reports/production", staff)).body.length > 0);
  assert.ok((await call("/api/reports/orders", staff)).body.length > 0);
});
