# HOME CHARGER INSTALLATION PORTAL

A full-stack web app (Node.js + Express + MySQL + JWT) with two panels — **OEM / Super Admin** and **Dealer** — featuring a modern **glassy, iPhone-style** responsive UI.

## ✨ Features
- Glassmorphism (frosted glass) theme with animated gradient background and app-icon styling
- Custom EV **logo**, **favicon**, and subtle **watermark**
- **Live interactive dashboard**: count-up KPI cards + 4 charts (line, bar, doughnut, pie)
- Dashboard **Export CSV**, **Export PDF**, and **Google Sheets Sync**
- **Import Dealers from Excel** (.xlsx/.xls) in the OEM panel
- **Collapsible sidebar** (hamburger toggle) + emoji icons
- Order timestamps shown in **IST (GMT+5:30)**, short format; tables include **Order ID** and **Dealer ID**
- **5-block numeric chassis input** with auto-advance
- **Unique chassis AND charger numbers** — duplicates trigger an on-screen **animated error**
- **Audit logs** with role-based visibility; authenticated exports (fixes the old "no token" error)
- **Default dealer password** = first 2 letters of name + last 2 digits of mobile (e.g. `Ra10`)
- Dealer self password change; fields auto-clear after saving
- Backend order-notification email + full logging

## 🚀 Setup (Windows 11 friendly)
1. `npm install`
2. Copy `.env.example` to `.env` and edit DB + SMTP credentials
3. Create the database: run `database/schema.sql` in MySQL (CLI or Workbench)
4. Start the server: `node server.js`
5. One-time: open `http://localhost:3000/api/auth/seed` to create the OEM login
6. Open `http://localhost:3000`
7. Default OEM login: **oem** / **Oem@12345** (change after first login)

## 🟢 Google Sheets setup (optional)
1. Create a Google Cloud project and **enable the Google Sheets API**
2. Create a **service account** and download its JSON key
3. In `.env`, set `GOOGLE_APPLICATION_CREDENTIALS=./service-account.json` and `GOOGLE_SHEET_ID=<your spreadsheet id>`
4. **Share** the target Google Sheet with the service account email (Editor access)
5. In the app: **Dashboard → Sync Google Sheet** (or the Google Sheets section)

## ⚠️ Notes
- **Chassis** and **charger** numbers must be unique; duplicates show an animated error: *"… already exists. Contact the administrator."*
- Gmail SMTP requires an **App Password** (with 2-Step Verification enabled), not your normal password.
