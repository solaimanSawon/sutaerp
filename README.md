# 🧵 SutaERP — Garment Factory ERP

A complete garment factory ERP web application for the Bangladesh RMG industry: HR, attendance, payroll, merchandising, line production, fabric inventory, export shipment, compliance and accounts — with role-based access, approval workflows and an audit log.

**Live Demo:** https://sutaerp.vercel.app

> Portfolio demo by [Solaiman Sawon](https://github.com/solaimanSawon). All factory, buyer and employee data is fictional; demo data is in-memory and resets on restart (or via "Reset demo data").

## Demo logins

| Role | Email | Password | Can do |
|---|---|---|---|
| Admin | `admin@sutaerp.app` | `Admin@123` | Everything, incl. payroll finalize & audit log |
| Production Manager | `manager@sutaerp.app` | `Manager@123` | Manage modules, approve leave & stock issues |
| Line Supervisor | `staff@sutaerp.app` | `Staff@123` | Attendance, production entry, leave apply, small stock issues |

## Modules

1. **Dashboard** — active orders, today's production, SMV-based line efficiency, shipment countdown, present workers, 7-day production chart, order-stage donut, low-stock & compliance alerts
2. **HR & Employees** — 40 seeded workers across 8 departments, grade/designation/line, search & department filter, CRUD
3. **Attendance & Leave** — daily attendance with shift (A/B), late/absent, overtime hours, monthly summary; leave apply → approve/reject
4. **Payroll** — one-click monthly process (basic + 45% allowance + OT at 2× hourly basic − absent deduction), salary sheet, printable payslip, Admin approval before finalize, CSV/print
5. **Merchandising / Orders** — buyers, styles, purchase orders with stage timeline (Confirmed → Fabric → Cutting → Sewing → Finishing → Shipped), progress %, export value
6. **Production** — line-wise daily output (3 sewing lines), target vs achieved, defect/reject %, SMV efficiency calculation, chart
7. **Inventory** — fabric & accessories stock, issue/return/purchase, low-stock alerts, supplier info; staff issues above 1,000 units need approval
8. **Shipment / Export** — packing cartons, pcs, export value, vessel, status
9. **Compliance** — fire safety, buyer audit, certificate checklist with due dates and overdue alerts
10. **Accounts-lite** — receipt/expense vouchers, buyer receivable, balance summary
11. **Approvals Inbox** — leave, payroll and big stock issues in one place
12. **Reports** — production / order status / payroll with CSV export and print
13. **Audit Log** (Admin) — every important action with user and role

## Architecture

- **Backend:** Node.js + Express REST API, JWT auth (HMAC-signed), hashed passwords, role middleware enforced on every route
- **Frontend:** Vanilla JS single-page app (no build step), Chart.js dashboards, calm professional slate design, responsive with collapsible sidebar
- **Data:** Rich in-memory seed (3 sewing lines, 40 employees, 6 buyer orders, 7 days of production, fabric stock) — swap the seed layer for PostgreSQL/SQL Server in production
- **Deploy:** Vercel-ready (`api/index.js` exports the Express app + `vercel.json` rewrite); also runs anywhere with `npm start`

## Run locally

```bash
npm install
npm start        # http://localhost:3000
npm test         # API tests: auth/roles, payroll math, efficiency, order flow, inventory, approvals
```

## Business rules implemented

- Overtime paid at **2× hourly basic** (basic ÷ 208 × 2), absent deduction = basic ÷ 30 per day
- Line efficiency = (achieved × SMV) ÷ (workers × hours × 60) × 100
- Production entries automatically advance order progress
- Stock issues check availability; large staff issues route to the Approvals Inbox before deducting stock
- Payroll must be approved by Admin before it is finalized
