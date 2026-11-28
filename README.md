# StockMate

StockMate is a local-first Electron desktop app for managing products, stock movements, categories, and sales. Inventory is stored in SQLite in the app's user-data directory and remains available after restarts.

## Setup

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm test
npm run lint
npm run build
```

## Desktop packages

```bash
npm run package
```

Electron Builder creates a macOS `.dmg` on macOS and a Windows NSIS `.exe` when packaging on Windows. The packaged files are written to `dist/desktop/` by the Adral desktop build.

## Features

- Dashboard metrics, recent products, and low-stock alerts
- Product search, category filtering, editing, and deletion
- Stock adjustment audit history and out-of-stock visibility
- Local category management
- Sales register with automatic stock reduction and sales totals
- Light and dark themes
