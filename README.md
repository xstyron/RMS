# 🍽 Restro POS

A production-ready, multi-tenant Point of Sale system for restaurants built with **React + Vite**, **Node.js + Express**, and **MySQL**.

---

## ✨ Feature List

| Module | Features |
|---|---|
| **Authentication** | JWT-based, role-scoped login (Super Admin / Admin / Staff) |
| **Dashboard** | Today's sales, orders, active tables, open orders |
| **POS Console** | Menu grid, category tabs, cart with qty controls, discounts, GST calc, order type selection (Dine-In/Takeaway/Delivery), table & waiter assignment |
| **KOT (Kitchen)** | Live kitchen screen with Pending/Preparing/Done status per item, auto-refresh every 30s |
| **Menu Management** | Add/Edit/Delete categories and items with GST rates & availability |
| **Table Management** | Add/Edit/Delete tables with seating capacity and live status |
| **Staff Management** | Add/Edit/Delete waiters/staff members |
| **Billing** | Pay cash/UPI/card, discount, generate 80mm thermal receipt via browser print |
| **Super Admin** | Global tenant dashboard, create new restaurants with admin credentials |
| **Multi-Tenancy** | Complete data isolation per restaurant via `tenant_id` |
| **Print** | KOT and Bill in 80mm thermal format via `window.print()` |

---

## 🛠 Prerequisites

- Node.js v18+
- MySQL Server v8+

---

## 🗄 Database Setup

Run the SQL schema against your MySQL server:

```bash
# Option A: Via MySQL CLI
mysql -u root -p < database/schema.sql

# Option B: Via Node script (run from /backend folder)
node -e "
const mysql = require('mysql2/promise');
const fs = require('fs');
async function run() {
  const c = await mysql.createConnection({ host:'localhost', user:'root', password:'', multipleStatements:true });
  await c.query(fs.readFileSync('../database/schema.sql','utf8'));
  console.log('Done'); await c.end();
}
run();
"
```

---

## ⚙ Backend Setup

```bash
cd backend
npm install
```

Edit `.env` with your MySQL credentials:
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=restaurant_pos
JWT_SECRET=super_secret_pos_key_123!
```

**Start backend:**
```bash
npm run dev     # Development (nodemon)
npm start       # Production
```

---

## 🌱 Seeding Demo Data

Run once after the DB schema is applied:

```bash
cd backend
npm run seed
```

> This truncates and repopulates all tables safely.

**What gets seeded:**
- 1 Super Admin
- 2 Restaurants (Spice Garden & Urban Tadka)
- 4 Users (Admin + Staff per restaurant)
- 20 Tables, 6 Waiters per restaurant
- 40 Menu Items across 4 categories with pricing & GST
- 6 Sample Orders (Dine-In, Takeaway, Delivery)

**To reset & re-seed:**
```bash
npm run seed   # Simply re-run — it clears then repopulates
```

---

## 🖥 Frontend Setup

```bash
cd frontend
npm install
npm run dev    # Starts on http://localhost:5173
```

---

## 🔑 Login Credentials

| Role | Email | Password |
|---|---|---|
| **Super Admin** | `superadmin@restropos.com` | `Super@123` |
| **Spice Garden Admin** | `admin@spicegarden.com` | `Admin@123` |
| **Spice Garden Staff** | `staff@spicegarden.com` | `Staff@123` |
| **Urban Tadka Admin** | `admin@urbantadka.com` | `Admin@123` |
| **Urban Tadka Staff** | `staff@urbantadka.com` | `Staff@123` |

> All passwords are hashed using bcrypt in the database.

---

## 🚀 Quick Start (After Setup)

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

Open **http://localhost:5173** in your browser.

---

## 🖨 Printing

**KOT**: Click "KOT" button on POS screen → creates an open order and sends to Kitchen screen.  
**Bill**: Click "Pay & Print" → creates+pays the order and opens browser print dialog (80mm layout).

Connect any thermal printer that shows up as a browser-accessible printer for physical receipt printing.

---

## 📁 Project Structure

```
POS/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/  (auth, menu, table, waiter, order, tenant)
│   │   ├── middlewares/  (auth, role)
│   │   ├── routes/
│   │   ├── seed.js       ← npm run seed
│   │   └── server.js
│   └── .env
├── frontend/
│   └── src/
│       ├── pages/  (Dashboard, POS, Kitchen, MenuManagement, TableManagement, StaffManagement, Settings, SuperAdmin, Login)
│       ├── components/ (Layout, PrintReceipt)
│       ├── store/ (useStore.js — Zustand)
│       └── services/api.js
└── database/schema.sql
```
