# Cedar ISP

Offline-first desktop app for small Internet Service Providers: subscribers, monthly billing, cash drawer, point of sale and a network map, all in one local SQLite database.

Built around how small ISPs work in Lebanon: payments in USD and Lebanese pounds, cash collection, and unreliable internet. It started as my graduation project at the Lebanese International University.

![Dashboard](docs/screenshots/dashboard.png)

| Subscribers | Payments |
|---|---|
| ![Subscribers](docs/screenshots/subscribers.png) | ![Payments](docs/screenshots/payments.png) |

All data in the screenshots is made up.

## Features

| Area | What it does |
|---|---|
| Subscribers | Expiry tracking, status filters, archive and restore, Excel import/export |
| Billing | Monthly invoice generation, manual invoices, partial payments, refunds, wallet balance |
| Currencies | USD and LBP on the same payment, with a configurable exchange rate |
| Cash drawer | Daily breakdown by type, employee and company |
| Point of sale | Barcode search, discounts, held orders, stock, pay later |
| Network map | Subscriber pins, stations and fiber boxes, distance measurement |
| Staff | Employee accounts with 17 permissions and an activity log |
| Backup | Daily automatic backup (last 7 kept), manual backup and restore |

## Tech stack

Electron 40, React 18, Material UI 7, SQLite, Leaflet, Recharts, bcryptjs.

## Getting started

You need Node.js and npm. The npm scripts are written for Windows.

```bash
npm install
npm start
```

Sign in with `admin` / `admin123`, then **change the password straight away** from the sidebar.

To build the Windows installer:

```bash
npm run dist
```

## Project structure

```
electron/
  main.js        Main process: window, backups, printing
  preload.js     API exposed to the UI through contextBridge
  database/      SQLite connection and schema
  ipc/           One handler file per feature
src/
  pages/         Screens
  components/    Shared UI
  services/      Wrappers around the preload API
```

## Known limitations

- **No router integration.** The app does not talk to MikroTik or RADIUS. Expiry dates are entered or imported, and lines are not cut automatically.
- **Permissions are enforced in the UI only.** The main process does not check who is calling, so anyone who can open DevTools can bypass them. Do not rely on roles to protect data from your own staff yet.
- **PPPoE passwords are stored in plain text** in the local database and its backups. Protect the computer and the backup files.
- **`xlsx` 0.18.5 has known vulnerabilities** when it reads crafted files. Only import spreadsheets you trust.
- The map needs an internet connection. The time zone is fixed to Asia/Beirut.

## Roadmap

- [ ] Check permissions in the main process
- [ ] Force a password change on first sign-in
- [ ] Update `xlsx` to a patched release
- [ ] MikroTik RouterOS API integration (sync PPPoE users, suspend on expiry)

## License

Copyright (C) 2026 Jawad Deeb

Licensed under the GNU Affero General Public License, version 3 or later. See [LICENSE](LICENSE).
