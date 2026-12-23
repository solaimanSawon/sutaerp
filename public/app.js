"use strict";
const $ = (s) => document.querySelector(s);
let token = localStorage.getItem("suta_token") || "";
let user = JSON.parse(localStorage.getItem("suta_user") || "null");
let charts = [];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
const money = (n) => "৳" + fmt(Math.round(n));
const usd = (n) => "$" + fmt(Math.round(n));
const canWrite = () => user && ["Admin", "Manager"].includes(user.role);
const isAdmin = () => user && user.role === "Admin";
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 3200); }
async function api(path, opts = {}) {
  const r = await fetch(path, { ...opts, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(opts.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401) logout(); throw new Error(data.error || "Request failed"); }
  return data;
}
const post = (p, b) => api(p, { method: "POST", body: JSON.stringify(b || {}) });
function pill(s) { const m = { Approved: "ok", Finalized: "ok", Present: "ok", Shipped: "ok", Completed: "ok", Active: "ok", Pending: "warn", "Pending Approval": "warn", "Due Soon": "warn", Late: "warn", Packing: "warn", Rejected: "bad", Absent: "bad", Overdue: "bad" }; return `<span class="pill ${m[s] || ""}">${esc(s)}</span>`; }
function modal(title, html) { $("#modalTitle").textContent = title; $("#modalBody").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); }
$("#modalClose").onclick = closeModal;
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
function formModal(title, fields, onSubmit) {
  modal(title, `<form id="mForm">${fields.map(f => f.type === "select"
    ? `<label>${f.label}<select name="${f.name}">${f.options.map(o => `<option ${o === f.value ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`
    : `<label>${f.label}<input name="${f.name}" type="${f.type || "text"}" value="${esc(f.value ?? "")}" ${f.required ? "required" : ""}></label>`).join("")}
    <button class="btn primary wide">Save</button></form>`);
  $("#mForm").onsubmit = async (e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.target)); try { await onSubmit(b); closeModal(); } catch (err) { toast(err.message); } };
}
function toCSV(rows, name) {
  if (!rows.length) return toast("Nothing to export");
  const csv = [Object.keys(rows[0]).join(","), ...rows.map(r => Object.values(r).map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = name + ".csv"; a.click();
}
const ICONS = { dashboard: "M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10", hr: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", attendance: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11", payroll: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6", orders: "M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0", production: "M2 20h20M4 20V9l5 4V9l5 4V4h6v16", inventory: "M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8", shipment: "M2 17l1.5 4h17L22 17M12 17V4M12 4l6 7H6z", compliance: "M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10zM9 12l2 2 4-4", accounts: "M4 4h16v16H4zM4 9h16M9 4v16", approvals: "M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4L12 14l-3-3", reports: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15v-2M12 17v-5M15 19v-8", audit: "M12 8v4l3 3M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9z" };
const PAGES = [
  ["dashboard", "Dashboard"], ["hr", "HR & Employees"], ["attendance", "Attendance & Leave"], ["payroll", "Payroll"],
  ["orders", "Merchandising / Orders"], ["production", "Production"], ["inventory", "Inventory"],
  ["shipment", "Shipment / Export"], ["compliance", "Compliance"], ["accounts", "Accounts"],
  ["approvals", "Approvals Inbox"], ["reports", "Reports"], ["audit", "Audit Log"],
];
function renderNav() {
  $("#nav").innerHTML = PAGES.filter(([id]) => id !== "audit" || isAdmin()).filter(([id]) => id !== "approvals" || canWrite())
    .map(([id, label]) => `<button data-page="${id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[id]}"/></svg>${label}</button>`).join("");
  document.querySelectorAll("#nav button").forEach(b => b.onclick = () => { location.hash = b.dataset.page; $(".sidebar").classList.remove("open"); });
}
async function route() {
  if (!token) return;
  const page = (location.hash || "#dashboard").slice(1);
  const found = PAGES.find(p => p[0] === page) || PAGES[0];
  $("#pageTitle").textContent = found[1];
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.page === found[0]));
  charts.forEach(c => c.destroy()); charts = [];
  $("#content").innerHTML = "<p class='muted'>Loading…</p>";
  try { await VIEWS[found[0]](); } catch (e) { $("#content").innerHTML = `<div class="alert bad">${esc(e.message)}</div>`; }
}
window.addEventListener("hashchange", route);
$("#menuBtn").onclick = () => $(".sidebar").classList.toggle("open");
function logout() { token = ""; user = null; localStorage.removeItem("suta_token"); localStorage.removeItem("suta_user"); $("#appView").classList.add("hidden"); $("#loginView").classList.remove("hidden"); }
$("#logoutBtn").onclick = logout;
$("#resetBtn").onclick = async () => { if (!canWrite()) return toast("Only Admin/Manager can reset demo data"); await post("/api/reset"); toast("Demo data reset"); route(); };
async function doLogin(email, password) {
  const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || "Login failed");
  token = d.token; user = d.user; localStorage.setItem("suta_token", token); localStorage.setItem("suta_user", JSON.stringify(user));
  $("#loginView").classList.add("hidden"); $("#appView").classList.remove("hidden");
  $("#userChip").innerHTML = `${esc(user.name)}<small>${esc(user.role)} · ${esc(user.email)}</small>`;
  $("#todayLbl").textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  renderNav(); route();
}
$("#loginForm").onsubmit = async (e) => { e.preventDefault(); try { await doLogin($("#liEmail").value, $("#liPass").value); } catch (err) { $("#loginErr").textContent = err.message; } };
document.querySelectorAll("[data-demo]").forEach(b => b.onclick = () => { const [e, p] = b.dataset.demo.split("|"); $("#liEmail").value = e; $("#liPass").value = p; doLogin(e, p).catch(err => $("#loginErr").textContent = err.message); });
/* ---------------- Views ---------------- */
const VIEWS = {};
VIEWS.dashboard = async () => {
  const d = await api("/api/dashboard"); const k = d.kpis;
  $("#content").innerHTML = `
  <div class="kpis">
    <div class="kpi"><small>Active Orders</small><b>${k.activeOrders}</b><span>${usd(k.exportValue)} export value</span></div>
    <div class="kpi"><small>Today's Production</small><b>${fmt(k.todayPcs)} pcs</b><span>3 sewing lines</span></div>
    <div class="kpi"><small>Line Efficiency</small><b>${k.avgEfficiency}%</b><span>SMV based, today</span></div>
    <div class="kpi"><small>Shipment Due (7 days)</small><b>${k.shipmentDueWeek}</b><span>orders to ship</span></div>
    <div class="kpi"><small>Present Today</small><b>${k.present}/${k.totalEmp}</b><span>workers & staff</span></div>
  </div>
  <div class="grid2"><div class="card"><h3>Production — last 7 days (pcs by line)</h3><canvas id="chProd"></canvas></div>
  <div class="card"><h3>Orders by stage</h3><canvas id="chStage"></canvas></div></div>
  <div class="grid2eq"><div class="card"><h3>⏳ Shipment countdown</h3>
    ${d.upcoming.map(o => `<p><b>${o.id}</b> ${esc(o.style)}<br><span class="muted">${esc(o.buyer)} · ship ${o.shipDate} · </span><span class="pill ${o.daysLeft <= 3 ? "bad" : o.daysLeft <= 7 ? "warn" : "grey"}">${o.daysLeft} days left</span>
    <div class="bar" style="margin-top:6px"><i style="width:${o.progress}%"></i></div><small class="muted">${o.progress}% produced (${fmt(o.produced)}/${fmt(o.qty)}) · ${esc(o.stage)}</small></p>`).join("")}</div>
  <div><div class="card"><h3>⚠ Low fabric / accessories stock</h3>
    ${d.lowStock.length ? d.lowStock.map(i => `<div class="alert"><b>${esc(i.name)}</b> — ${fmt(i.stock)} ${i.unit} left (reorder at ${fmt(i.reorder)})</div>`).join("") : "<p class='muted'>All stock healthy.</p>"}</div>
  <div class="card"><h3>🛡 Compliance alerts</h3>
    ${d.overdueCompliance.map(c => `<div class="alert ${c.status === "Overdue" ? "bad" : ""}"><b>${esc(c.item)}</b> — ${pill(c.status)} <span class="muted">due ${c.due}</span></div>`).join("") || "<p class='muted'>Nothing due.</p>"}</div></div></div>`;
  const colors = ["#5b5f97", "#7d819e", "#a3a7bd"];
  charts.push(new Chart($("#chProd"), { type: "bar", data: { labels: d.chart.labels.map(x => x.slice(5)), datasets: d.chart.lines.map((l, i) => ({ label: l.line, data: l.data, backgroundColor: colors[i], borderRadius: 5 })) }, options: { plugins: { legend: { position: "bottom" } }, scales: { x: { stacked: true }, y: { stacked: true } } } }));
  charts.push(new Chart($("#chStage"), { type: "doughnut", data: { labels: d.stages.map(s => s.stage), datasets: [{ data: d.stages.map(s => s.count), backgroundColor: ["#c9ccd8", "#a3a7bd", "#7d819e", "#5b5f97", "#454a7a", "#4c7a5b"] }] }, options: { plugins: { legend: { position: "bottom" } } } }));
};
VIEWS.hr = async () => {
  $("#content").innerHTML = `<div class="toolbar"><input id="q" placeholder="Search name / ID / designation…">
    <select id="dept"><option value="">All departments</option>${["Sewing","Cutting","Finishing","Quality","Merchandising","HR & Admin","Store","Accounts"].map(d => `<option>${d}</option>`).join("")}</select>
    <span class="sp"></span>${canWrite() ? `<button class="btn primary" id="addEmp">+ Add employee</button>` : ""}</div><div class="tblwrap" id="tbl"></div>`;
  const load = async () => {
    const rows = await api(`/api/employees?q=${encodeURIComponent($("#q").value)}&dept=${encodeURIComponent($("#dept").value)}`);
    $("#tbl").innerHTML = `<table><tr><th>ID</th><th>Name</th><th>Department</th><th>Designation</th><th>Grade</th><th>Line</th><th>Basic</th><th>Gross</th><th>Status</th><th></th></tr>
    ${rows.map(e => `<tr><td>${e.id}</td><td><b>${esc(e.name)}</b><br><small class="muted">${esc(e.phone)}</small></td><td>${esc(e.dept)}</td><td>${esc(e.designation)}</td><td>${esc(e.grade)}</td><td>${esc(e.line)}</td><td>${money(e.basic)}</td><td>${money(e.basic + e.allowance)}</td><td>${pill(e.status)}</td>
    <td>${canWrite() ? `<button class="btn small" data-edit="${e.id}">Edit</button>` : ""} ${isAdmin() ? `<button class="btn small danger" data-del="${e.id}">Delete</button>` : ""}</td></tr>`).join("")}</table>
    <p class="muted" style="padding:8px">${rows.length} employees</p>`;
    document.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { if (confirm("Delete this employee?")) { await api("/api/employees/" + b.dataset.del, { method: "DELETE" }); toast("Deleted"); load(); } });
    document.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { const e = rows.find(x => x.id === b.dataset.edit);
      formModal("Edit employee", [{ name: "name", label: "Name", value: e.name }, { name: "dept", label: "Department", type: "select", options: ["Sewing","Cutting","Finishing","Quality","Merchandising","HR & Admin","Store","Accounts"], value: e.dept },
        { name: "designation", label: "Designation", value: e.designation }, { name: "grade", label: "Grade", type: "select", options: ["Grade 1","Grade 2","Grade 3","Grade 4","Grade 5","Staff"], value: e.grade },
        { name: "basic", label: "Basic salary (৳)", type: "number", value: e.basic }, { name: "status", label: "Status", type: "select", options: ["Active", "Inactive"], value: e.status }],
        async (body) => { await api("/api/employees/" + e.id, { method: "PUT", body: JSON.stringify(body) }); toast("Employee updated"); load(); }); });
  };
  $("#q").oninput = load; $("#dept").onchange = load;
  if (canWrite()) $("#addEmp").onclick = () => formModal("Add employee", [{ name: "name", label: "Full name", required: 1 },
    { name: "dept", label: "Department", type: "select", options: ["Sewing","Cutting","Finishing","Quality","Merchandising","HR & Admin","Store","Accounts"] },
    { name: "designation", label: "Designation" }, { name: "grade", label: "Grade", type: "select", options: ["Grade 1","Grade 2","Grade 3","Grade 4","Grade 5","Staff"] },
    { name: "basic", label: "Basic salary (৳)", type: "number", value: 12500 }, { name: "line", label: "Line (if sewing)" }, { name: "phone", label: "Phone" }],
    async (b) => { await post("/api/employees", b); toast("Employee added"); load(); });
  load();
};

VIEWS.attendance = async () => {
  const todayStr = new Date().toISOString().slice(0, 10);
  $("#content").innerHTML = `<div class="toolbar"><input type="date" id="attDate" value="${todayStr}"><span class="sp"></span>
    <button class="btn" id="sumBtn">Monthly summary</button><button class="btn primary" id="leaveBtn">+ Apply leave</button></div>
    <div class="tblwrap" id="tbl"></div><div class="card"><h3>Leave applications</h3><div id="leaves"></div></div>`;
  const load = async () => {
    const rows = await api("/api/attendance?date=" + $("#attDate").value);
    $("#tbl").innerHTML = rows.length ? `<table><tr><th>Employee</th><th>Dept</th><th>Shift</th><th>Status</th><th>OT hours</th><th></th></tr>
    ${rows.map(a => `<tr><td><b>${esc(a.name)}</b><br><small class="muted">${a.empId}</small></td><td>${esc(a.dept)}</td><td>${esc(a.shift)}</td><td>${pill(a.status)}</td><td>${a.otHours}h</td>
    <td><button class="btn small" data-att="${a.empId}">Update</button></td></tr>`).join("")}</table>` : "<p class='muted' style='padding:12px'>No attendance for this date yet.</p>";
    document.querySelectorAll("[data-att]").forEach(b => b.onclick = () => { const a = rows.find(x => x.empId === b.dataset.att);
      formModal("Attendance — " + a.name, [{ name: "status", label: "Status", type: "select", options: ["Present", "Absent", "Late"], value: a.status },
        { name: "shift", label: "Shift", type: "select", options: ["A (08:00-17:00)", "B (14:00-22:00)"], value: a.shift },
        { name: "otHours", label: "Overtime hours", type: "number", value: a.otHours }],
        async (body) => { await post("/api/attendance", { empId: a.empId, date: $("#attDate").value, ...body }); toast("Attendance saved"); load(); }); });
    const leaves = await api("/api/leaves");
    $("#leaves").innerHTML = `<table><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th></th></tr>
    ${leaves.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${esc(l.type)}</td><td>${l.from}</td><td>${l.to}</td><td>${esc(l.reason)}</td><td>${pill(l.status)}</td>
    <td>${canWrite() && l.status === "Pending" ? `<button class="btn small" data-lv-ok="${l.id}">Approve</button> <button class="btn small danger" data-lv-no="${l.id}">Reject</button>` : ""}</td></tr>`).join("")}</table>`;
    document.querySelectorAll("[data-lv-ok]").forEach(b => b.onclick = async () => { await post(`/api/leaves/${b.dataset.lvOk}/decide`, { approve: true }); toast("Leave approved"); load(); });
    document.querySelectorAll("[data-lv-no]").forEach(b => b.onclick = async () => { await post(`/api/leaves/${b.dataset.lvNo}/decide`, { approve: false }); toast("Leave rejected"); load(); });
  };
  $("#attDate").onchange = load;
  $("#sumBtn").onclick = async () => { const rows = await api("/api/attendance/summary");
    modal("Attendance summary — this month", `<div class="tblwrap"><table><tr><th>Employee</th><th>Present</th><th>Absent</th><th>Late</th><th>OT</th></tr>
    ${rows.map(r => `<tr><td><b>${esc(r.name)}</b><br><small class="muted">${esc(r.dept)}</small></td><td>${r.present}</td><td>${r.absent}</td><td>${r.late}</td><td>${r.otHours}h</td></tr>`).join("")}</table></div>`); };
  $("#leaveBtn").onclick = async () => { const emps = await api("/api/employees");
    modal("Apply leave", `<form id="lvForm"><label>Employee<select name="empId">${emps.map(e => `<option value="${e.id}">${esc(e.name)} (${e.id})</option>`).join("")}</select></label>
    <label>Type<select name="type"><option>Casual</option><option>Sick</option><option>Earned</option></select></label>
    <div class="frow"><label>From<input type="date" name="from" required></label><label>To<input type="date" name="to" required></label></div>
    <label>Reason<input name="reason"></label><button class="btn primary wide">Submit for approval</button></form>`);
    $("#lvForm").onsubmit = async (e) => { e.preventDefault(); try { await post("/api/leaves", Object.fromEntries(new FormData(e.target))); closeModal(); toast("Leave applied — pending approval"); load(); } catch (err) { toast(err.message); } }; };
  load();
};
VIEWS.payroll = async () => {
  const month = new Date().toISOString().slice(0, 7);
  $("#content").innerHTML = `<div class="toolbar"><input type="month" id="payMonth" value="${month}">
    ${canWrite() ? `<button class="btn primary" id="procBtn">▶ Process payroll</button>` : ""}<span class="sp"></span>
    <span class="muted">OT = 2× hourly basic · Absent deduction = basic/30 per day</span></div><div id="payArea"></div>`;
  const showSheet = (p) => {
    $("#payArea").innerHTML = `<div class="card"><h3>Salary sheet — ${p.month} ${pill(p.status)} <span class="muted">· Total ${money(p.total)} · ${p.rows.length} employees</span></h3>
    <div class="toolbar">${isAdmin() && p.status === "Pending Approval" ? `<button class="btn primary" id="payOk">✓ Approve & finalize</button><button class="btn danger" id="payNo">Reject</button>` : ""}
    <button class="btn" id="payCsv">⬇ CSV</button><button class="btn" onclick="window.print()">🖨 Print sheet</button></div>
    <div class="tblwrap"><table><tr><th>Employee</th><th>Dept</th><th>Basic</th><th>Allowance</th><th>OT</th><th>OT pay</th><th>Absent</th><th>Deduction</th><th>Net pay</th><th></th></tr>
    ${p.rows.map(r => `<tr><td><b>${esc(r.name)}</b><br><small class="muted">${r.empId} · ${esc(r.grade)}</small></td><td>${esc(r.dept)}</td><td>${money(r.basic)}</td><td>${money(r.allowance)}</td><td>${r.otHours}h</td><td>${money(r.otPay)}</td><td>${r.absentDays}</td><td>${money(r.deduction)}</td><td><b>${money(r.net)}</b></td>
    <td><button class="btn small" data-slip="${r.empId}">Payslip</button></td></tr>`).join("")}</table></div></div>`;
    if ($("#payOk")) $("#payOk").onclick = async () => { await post(`/api/payroll/${p.id}/decide`, { approve: true }); toast("Payroll finalized"); loadList(); };
    if ($("#payNo")) $("#payNo").onclick = async () => { await post(`/api/payroll/${p.id}/decide`, { approve: false }); toast("Payroll rejected"); loadList(); };
    $("#payCsv").onclick = () => toCSV(p.rows, "payroll-" + p.month);
    document.querySelectorAll("[data-slip]").forEach(b => b.onclick = () => { const r = p.rows.find(x => x.empId === b.dataset.slip);
      modal("Payslip — " + p.month, `<div id="slip"><h3 style="text-align:center">🧵 SutaERP Garments Ltd<br><small class="muted">Payslip · ${p.month} · ${p.status}</small></h3>
      <table><tr><td>Employee</td><td><b>${esc(r.name)}</b> (${r.empId})</td></tr><tr><td>Department / Grade</td><td>${esc(r.dept)} · ${esc(r.grade)}</td></tr>
      <tr><td>Basic salary</td><td>${money(r.basic)}</td></tr><tr><td>Allowances</td><td>${money(r.allowance)}</td></tr>
      <tr><td>Overtime (${r.otHours}h)</td><td>${money(r.otPay)}</td></tr><tr><td>Absent deduction (${r.absentDays} day)</td><td>− ${money(r.deduction)}</td></tr>
      <tr><td><b>Net pay</b></td><td><b>${money(r.net)}</b></td></tr></table>
      <p class="fine">Fictional demo payslip.</p></div><button class="btn primary wide" onclick="window.print()">🖨 Print payslip</button>`); });
  };
  const loadList = async () => {
    const list = await api("/api/payrolls");
    if (!list.length) { $("#payArea").innerHTML = `<div class="card"><p class="muted">No payroll processed yet. ${canWrite() ? "Pick a month and press Process payroll." : ""}</p></div>`; return; }
    const p = await api("/api/payroll/" + list[0].id); showSheet(p);
  };
  if (canWrite()) $("#procBtn").onclick = async () => { const p = await post("/api/payroll/process", { month: $("#payMonth").value }); toast("Payroll processed — pending Admin approval"); showSheet(p); };
  loadList();
};
VIEWS.orders = async () => {
  const stages = ["Confirmed", "Fabric", "Cutting", "Sewing", "Finishing", "Shipped"];
  $("#content").innerHTML = `<div class="toolbar"><input id="q" placeholder="Search PO / style / buyer…">
    <select id="stage"><option value="">All stages</option>${stages.map(s => `<option>${s}</option>`).join("")}</select>
    <span class="sp"></span>${canWrite() ? `<button class="btn primary" id="addOrder">+ New purchase order</button>` : ""}</div><div id="orders"></div>`;
  const load = async () => {
    const rows = await api(`/api/orders?q=${encodeURIComponent($("#q").value)}&stage=${encodeURIComponent($("#stage").value)}`);
    $("#orders").innerHTML = rows.map(o => `<div class="card"><h3>${o.id} · ${esc(o.style)} <span class="pill">${esc(o.stage)}</span></h3>
      <p class="muted" style="margin:4px 0">${esc(o.buyer)} · ${esc(o.item)} · ${fmt(o.qty)} pcs × ${usd(o.price)} = <b>${usd(o.value)}</b> · Ship by <b>${o.shipDate}</b></p>
      <div class="timeline">${stages.map((s, i) => `<span class="${i <= stages.indexOf(o.stage) ? "done" : ""}">${s}</span>`).join("")}</div>
      <div style="display:flex;gap:12px;align-items:center"><div class="bar" style="flex:1"><i style="width:${o.progress}%"></i></div><span>${o.progress}% produced (${fmt(o.produced)}/${fmt(o.qty)})</span>
      ${canWrite() && o.stage !== "Shipped" ? `<button class="btn small primary" data-adv="${o.id}">Move to ${stages[stages.indexOf(o.stage) + 1]} →</button>` : ""}</div></div>`).join("") || "<p class='muted'>No orders match.</p>";
    document.querySelectorAll("[data-adv]").forEach(b => b.onclick = async () => { await post(`/api/orders/${b.dataset.adv}/advance`); toast("Order stage updated"); load(); });
  };
  $("#q").oninput = load; $("#stage").onchange = load;
  if (canWrite()) $("#addOrder").onclick = async () => { const buyers = await api("/api/buyers");
    modal("New purchase order", `<form id="oForm"><label>Buyer<select name="buyerId">${buyers.map(b => `<option value="${b.id}">${esc(b.name)} (${esc(b.country)})</option>`).join("")}</select></label>
    <label>Style<input name="style" required placeholder="e.g. NW-SS26-120 Men's Tee"></label><label>Item<input name="item" placeholder="Basic T-Shirt"></label>
    <div class="frow"><label>Quantity (pcs)<input name="qty" type="number" required value="10000"></label><label>Price / pc (USD)<input name="price" type="number" step="0.01" value="3.50"></label></div>
    <label>Shipment date<input name="shipDate" type="date" required></label><button class="btn primary wide">Create order</button></form>`);
    $("#oForm").onsubmit = async (e) => { e.preventDefault(); try { await post("/api/orders", Object.fromEntries(new FormData(e.target))); closeModal(); toast("Order created"); load(); } catch (err) { toast(err.message); } }; };
  load();
};
VIEWS.production = async () => {
  $("#content").innerHTML = `<div class="toolbar"><input type="date" id="pDate"><span class="muted">Leave empty for all days</span><span class="sp"></span>
    <button class="btn primary" id="addProd">+ Daily output entry</button></div>
    <div class="card"><h3>Line efficiency — today vs target</h3><canvas id="chEff"></canvas></div><div class="tblwrap" id="tbl"></div>`;
  const load = async () => {
    const rows = await api("/api/production" + ($("#pDate").value ? "?date=" + $("#pDate").value : ""));
    $("#tbl").innerHTML = `<table><tr><th>Date</th><th>Line</th><th>Order</th><th>Target</th><th>Achieved</th><th>Achieve %</th><th>Defects</th><th>Defect %</th><th>SMV</th><th>Workers</th><th>Efficiency</th></tr>
    ${rows.map(p => `<tr><td>${p.date}</td><td><b>${esc(p.line)}</b></td><td>${p.orderId}</td><td>${fmt(p.target)}</td><td><b>${fmt(p.achieved)}</b></td>
    <td><span class="pill ${p.achievePct >= 95 ? "ok" : p.achievePct >= 85 ? "warn" : "bad"}">${p.achievePct}%</span></td><td>${p.defects}</td><td>${p.defectPct}%</td><td>${p.smv}</td><td>${p.workers}</td>
    <td><b>${p.efficiency}%</b></td></tr>`).join("")}</table>`;
    const todayStr = new Date().toISOString().slice(0, 10);
    const todays = rows.filter(p => p.date === todayStr);
    charts.forEach(c => c.destroy()); charts = [];
    if (todays.length) charts.push(new Chart($("#chEff"), { type: "bar", data: { labels: todays.map(p => p.line), datasets: [
      { label: "Target", data: todays.map(p => p.target), backgroundColor: "#c9ccd8", borderRadius: 5 },
      { label: "Achieved", data: todays.map(p => p.achieved), backgroundColor: "#5b5f97", borderRadius: 5 }] },
      options: { plugins: { legend: { position: "bottom" } } } }));
  };
  $("#pDate").onchange = load;
  $("#addProd").onclick = async () => { const orders = await api("/api/orders");
    modal("Daily production entry", `<form id="prForm"><div class="frow"><label>Line<select name="line"><option>Line 1</option><option>Line 2</option><option>Line 3</option></select></label>
    <label>Order<select name="orderId">${orders.map(o => `<option value="${o.id}">${o.id} — ${esc(o.style)}</option>`).join("")}</select></label></div>
    <div class="frow"><label>Target (pcs)<input name="target" type="number" required value="1000"></label><label>Achieved (pcs)<input name="achieved" type="number" required value="920"></label></div>
    <div class="frow"><label>Defects / rejects<input name="defects" type="number" value="14"></label><label>SMV (minutes)<input name="smv" type="number" step="0.1" value="12.5"></label></div>
    <div class="frow"><label>Workers on line<input name="workers" type="number" value="30"></label><label>Working hours<input name="hours" type="number" value="8"></label></div>
    <button class="btn primary wide">Save entry</button></form>`);
    $("#prForm").onsubmit = async (e) => { e.preventDefault(); try { const r = await post("/api/production", Object.fromEntries(new FormData(e.target))); closeModal(); toast(`Saved — line efficiency ${r.efficiency}%`); load(); } catch (err) { toast(err.message); } }; };
  load();
};

VIEWS.inventory = async () => {
  $("#content").innerHTML = `<div class="toolbar"><input id="q" placeholder="Search fabric / accessories / supplier…"><span class="sp"></span>
    <button class="btn" id="moveBtn">⇄ Issue / Return / Purchase</button>${canWrite() ? `<button class="btn primary" id="addItem">+ Add item</button>` : ""}</div>
    <div class="tblwrap" id="tbl"></div><div class="card"><h3>Stock movement history</h3><div id="moves"></div></div>`;
  const load = async () => {
    const rows = await api("/api/items?q=" + encodeURIComponent($("#q").value));
    $("#tbl").innerHTML = `<table><tr><th>Item</th><th>Type</th><th>Stock</th><th>Reorder level</th><th>Supplier</th><th>Status</th></tr>
    ${rows.map(i => `<tr><td><b>${esc(i.name)}</b><br><small class="muted">${i.id}</small></td><td>${esc(i.type)}</td><td><b>${fmt(i.stock)}</b> ${i.unit}</td><td>${fmt(i.reorder)} ${i.unit}</td><td>${esc(i.supplier)}</td>
    <td>${i.low ? `<span class="pill bad">Low stock</span>` : `<span class="pill ok">OK</span>`}</td></tr>`).join("")}</table>`;
    const moves = await api("/api/stock-moves");
    $("#moves").innerHTML = `<table><tr><th>Date</th><th>Item</th><th>Kind</th><th>Qty</th><th>Reference</th><th>By</th><th>Status</th></tr>
    ${moves.map(m => `<tr><td>${m.date}</td><td>${esc(m.item)}</td><td>${pill(m.kind)}</td><td>${fmt(m.qty)}</td><td>${esc(m.ref)}</td><td>${esc(m.by)}</td><td>${pill(m.status)}</td></tr>`).join("")}</table>`;
  };
  $("#q").oninput = load;
  $("#moveBtn").onclick = async () => { const items = await api("/api/items");
    modal("Stock movement", `<form id="mvForm"><label>Item<select name="itemId">${items.map(i => `<option value="${i.id}">${esc(i.name)} — ${fmt(i.stock)} ${i.unit}</option>`).join("")}</select></label>
    <div class="frow"><label>Kind<select name="kind"><option>Issue</option><option>Return</option><option>Purchase</option></select></label>
    <label>Quantity<input name="qty" type="number" required value="100"></label></div>
    <label>Reference (order / line / supplier)<input name="ref" placeholder="PO-2401 / Line 1"></label>
    <p class="fine">Staff issues above 1,000 units need Manager approval (see Approvals Inbox).</p>
    <button class="btn primary wide">Save movement</button></form>`);
    $("#mvForm").onsubmit = async (e) => { e.preventDefault(); try { const r = await post("/api/stock-moves", Object.fromEntries(new FormData(e.target))); closeModal(); toast(r.status === "Pending" ? "Sent for approval" : "Stock updated — now " + fmt(r.stock)); load(); } catch (err) { toast(err.message); } }; };
  if (canWrite()) $("#addItem").onclick = () => formModal("Add inventory item", [{ name: "name", label: "Item name", required: 1 },
    { name: "type", label: "Type", type: "select", options: ["Fabric", "Accessories", "Packing"] }, { name: "unit", label: "Unit", type: "select", options: ["kg", "yds", "pcs", "gross"] },
    { name: "stock", label: "Opening stock", type: "number", value: 1000 }, { name: "reorder", label: "Reorder level", type: "number", value: 300 }, { name: "supplier", label: "Supplier" }],
    async (b) => { await post("/api/items", b); toast("Item added"); load(); });
  load();
};
VIEWS.shipment = async () => {
  $("#content").innerHTML = `<div class="toolbar"><span class="muted">Export shipments & packing</span><span class="sp"></span>
    ${canWrite() ? `<button class="btn primary" id="addShip">+ Plan shipment</button>` : ""}</div><div class="tblwrap" id="tbl"></div>`;
  const load = async () => { const rows = await api("/api/shipments");
    $("#tbl").innerHTML = `<table><tr><th>Shipment</th><th>Order / Style</th><th>Buyer</th><th>Date</th><th>Cartons</th><th>Pcs</th><th>Export value</th><th>Vessel</th><th>Status</th></tr>
    ${rows.map(s => `<tr><td><b>${s.id}</b></td><td>${s.orderId}<br><small class="muted">${esc(s.style)}</small></td><td>${esc(s.buyer)}</td><td>${s.date}</td><td>${fmt(s.cartons)}</td><td>${fmt(s.pcs)}</td><td><b>${usd(s.value)}</b></td><td>${esc(s.vessel)}</td><td>${pill(s.status)}</td></tr>`).join("")}</table>`; };
  if (canWrite()) $("#addShip").onclick = async () => { const orders = await api("/api/orders");
    modal("Plan shipment", `<form id="shForm"><label>Order<select name="orderId">${orders.map(o => `<option value="${o.id}">${o.id} — ${esc(o.style)}</option>`).join("")}</select></label>
    <div class="frow"><label>Date<input name="date" type="date" required></label><label>Cartons<input name="cartons" type="number" value="500"></label></div>
    <div class="frow"><label>Pcs<input name="pcs" type="number" value="12000"></label><label>Status<select name="status"><option>Planned</option><option>Packing</option><option>Shipped</option></select></label></div>
    <label>Vessel<input name="vessel" placeholder="MV …"></label><button class="btn primary wide">Save shipment</button></form>`);
    $("#shForm").onsubmit = async (e) => { e.preventDefault(); try { await post("/api/shipments", Object.fromEntries(new FormData(e.target))); closeModal(); toast("Shipment planned"); load(); } catch (err) { toast(err.message); } }; };
  load();
};
VIEWS.compliance = async () => {
  $("#content").innerHTML = `<div class="toolbar"><span class="muted">Fire safety · buyer audits · certificates</span><span class="sp"></span>
    ${canWrite() ? `<button class="btn primary" id="addCmp">+ Add checklist item</button>` : ""}</div><div class="tblwrap" id="tbl"></div>`;
  const load = async () => { const rows = await api("/api/compliance");
    $("#tbl").innerHTML = `<table><tr><th>Checklist item</th><th>Category</th><th>Owner</th><th>Due date</th><th>Days left</th><th>Status</th><th></th></tr>
    ${rows.map(c => `<tr><td><b>${esc(c.item)}</b></td><td>${esc(c.category)}</td><td>${esc(c.owner)}</td><td>${c.due}</td>
    <td>${c.status === "Completed" ? "—" : `<span class="pill ${c.daysLeft < 0 ? "bad" : c.daysLeft <= 14 ? "warn" : "grey"}">${c.daysLeft} days</span>`}</td><td>${pill(c.status)}</td>
    <td>${canWrite() && c.status !== "Completed" ? `<button class="btn small" data-done="${c.id}">Mark done</button>` : ""}</td></tr>`).join("")}</table>`;
    document.querySelectorAll("[data-done]").forEach(b => b.onclick = async () => { await post(`/api/compliance/${b.dataset.done}/complete`); toast("Marked completed"); load(); }); };
  if (canWrite()) $("#addCmp").onclick = () => formModal("Add compliance item", [{ name: "item", label: "Checklist item", required: 1 },
    { name: "category", label: "Category", type: "select", options: ["Fire Safety", "Audit", "Certificate", "Environment"] },
    { name: "due", label: "Due date", type: "date", required: 1 }, { name: "owner", label: "Owner" }],
    async (b) => { await post("/api/compliance", b); toast("Compliance item added"); load(); });
  load();
};
VIEWS.accounts = async () => {
  const s = await api("/api/accounts/summary");
  $("#content").innerHTML = `<div class="kpis">
    <div class="kpi"><small>Receipts</small><b>${money(s.receipts)}</b><span>buyer TT & others</span></div>
    <div class="kpi"><small>Expenses</small><b>${money(s.expenses)}</b><span>voucher based</span></div>
    <div class="kpi"><small>Balance</small><b>${money(s.balance)}</b><span>receipts − expenses</span></div>
    <div class="kpi"><small>Finalized Payroll</small><b>${money(s.payrollTotal)}</b><span>all months</span></div></div>
  <div class="toolbar"><span class="muted">Vouchers & buyer receivable</span><span class="sp"></span>
    ${canWrite() ? `<button class="btn primary" id="addVch">+ New voucher</button>` : ""}</div>
  <div class="grid2eq"><div class="tblwrap" id="tbl"></div>
  <div class="card"><h3>Buyer receivable (shipped orders)</h3>
  ${s.receivable.length ? s.receivable.map(r => `<p><b>${r.orderId}</b> ${esc(r.buyer)}<br><span class="muted">Value ${usd(r.valueUSD)} · Due (50%) </span><b>${usd(r.dueUSD)}</b></p>`).join("") : "<p class='muted'>No shipped orders yet.</p>"}</div></div>`;
  const load = async () => { const rows = await api("/api/vouchers");
    $("#tbl").innerHTML = `<table><tr><th>Date</th><th>Type</th><th>Head</th><th>Amount</th></tr>
    ${rows.map(v => `<tr><td>${v.date}</td><td>${pill(v.type)}</td><td><b>${esc(v.head)}</b><br><small class="muted">${esc(v.note)}</small></td><td>${money(v.amount)}</td></tr>`).join("")}</table>`; };
  if (canWrite()) $("#addVch").onclick = () => formModal("New voucher", [{ name: "type", label: "Type", type: "select", options: ["Expense", "Receipt"] },
    { name: "head", label: "Head", required: 1 }, { name: "amount", label: "Amount (৳)", type: "number", required: 1 }, { name: "note", label: "Note" }],
    async (b) => { await post("/api/vouchers", b); toast("Voucher saved"); VIEWS.accounts(); });
  load();
};
VIEWS.approvals = async () => {
  const d = await api("/api/approvals");
  const empty = !d.leaves.length && !d.payrolls.length && !d.stockMoves.length;
  $("#content").innerHTML = empty ? `<div class="card"><p>🎉 Nothing waiting for approval.</p></div>` : `
  ${d.leaves.length ? `<div class="card"><h3>Leave requests</h3><table><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Reason</th><th></th></tr>
    ${d.leaves.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${esc(l.type)}</td><td>${l.from} → ${l.to}</td><td>${esc(l.reason)}</td>
    <td><button class="btn small primary" data-ok="leaves/${l.id}">Approve</button> <button class="btn small danger" data-no="leaves/${l.id}">Reject</button></td></tr>`).join("")}</table></div>` : ""}
  ${d.payrolls.length ? `<div class="card"><h3>Payroll approval ${isAdmin() ? "" : "<span class='muted'>(Admin only)</span>"}</h3><table><tr><th>Month</th><th>Employees</th><th>Total</th><th></th></tr>
    ${d.payrolls.map(p => `<tr><td><b>${p.month}</b></td><td>${p.count}</td><td>${money(p.total)}</td>
    <td>${isAdmin() ? `<button class="btn small primary" data-ok="payroll/${p.id}">Approve & finalize</button> <button class="btn small danger" data-no="payroll/${p.id}">Reject</button>` : ""}</td></tr>`).join("")}</table></div>` : ""}
  ${d.stockMoves.length ? `<div class="card"><h3>Fabric / stock issues above limit</h3><table><tr><th>Item</th><th>Kind</th><th>Qty</th><th>Reference</th><th>Requested by</th><th></th></tr>
    ${d.stockMoves.map(m => `<tr><td><b>${esc(m.item)}</b></td><td>${esc(m.kind)}</td><td>${fmt(m.qty)}</td><td>${esc(m.ref)}</td><td>${esc(m.by)}</td>
    <td><button class="btn small primary" data-ok="stock-moves/${m.id}">Approve</button> <button class="btn small danger" data-no="stock-moves/${m.id}">Reject</button></td></tr>`).join("")}</table></div>` : ""}`;
  document.querySelectorAll("[data-ok]").forEach(b => b.onclick = async () => { await post("/api/" + b.dataset.ok + "/decide", { approve: true }); toast("Approved"); VIEWS.approvals(); });
  document.querySelectorAll("[data-no]").forEach(b => b.onclick = async () => { await post("/api/" + b.dataset.no + "/decide", { approve: false }); toast("Rejected"); VIEWS.approvals(); });
};
VIEWS.reports = async () => {
  $("#content").innerHTML = `<div class="toolbar">
    ${[["production", "Production report"], ["orders", "Order status report"], ["payroll", "Payroll report"]].map(([k, l]) => `<button class="btn" data-rep="${k}">${l}</button>`).join("")}
    <span class="sp"></span><button class="btn" id="repCsv">⬇ CSV</button><button class="btn" onclick="window.print()">🖨 Print</button></div>
    <div class="tblwrap" id="tbl"><p class="muted" style="padding:12px">Choose a report above.</p></div>`;
  let current = [], name = "report";
  const load = async (kind) => { current = await api("/api/reports/" + kind); name = kind + "-report";
    if (!current.length) { $("#tbl").innerHTML = "<p class='muted' style='padding:12px'>No data yet — process payroll first for the payroll report.</p>"; return; }
    const cols = Object.keys(current[0]);
    $("#tbl").innerHTML = `<table><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr>
    ${current.map(r => `<tr>${cols.map(c => `<td>${esc(r[c])}</td>`).join("")}</tr>`).join("")}</table>`; };
  document.querySelectorAll("[data-rep]").forEach(b => b.onclick = () => load(b.dataset.rep));
  $("#repCsv").onclick = () => toCSV(current, name);
  load("production");
};
VIEWS.audit = async () => {
  const rows = await api("/api/audit");
  $("#content").innerHTML = `<div class="tblwrap"><table><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Detail</th></tr>
  ${rows.map(a => `<tr><td>${new Date(a.at).toLocaleString()}</td><td>${esc(a.user)}</td><td>${pill(a.role)}</td><td><b>${esc(a.action)}</b></td><td>${esc(a.detail)}</td></tr>`).join("")}</table></div>`;
};

/* restore saved session — must run after VIEWS is defined above */
if (token && user) { $("#loginView").classList.add("hidden"); $("#appView").classList.remove("hidden"); $("#userChip").innerHTML = `${esc(user.name)}<small>${esc(user.role)} · ${esc(user.email)}</small>`; renderNav(); route(); }

/* demo auto-login for portfolio screenshots: /?demo=1 */
if(new URLSearchParams(location.search).get("demo")==="1"){setTimeout(()=>{const b=document.querySelector("[data-demo],[data-fill]");if(b){b.click();const f=document.querySelector("#loginForm");if(f&&b.hasAttribute("data-fill"))f.requestSubmit();}},300);}
