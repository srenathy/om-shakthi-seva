# Om Shakthi Seva

For a trial open Om-Shakthi.html in a browser that permits local storage. Use fictitious data. It saves to that browser only, has no password and will lose data if storage is cleared. Rebuild with node bundle.js after installing dependencies.

## Server edition

Use Node.js 24. From the extracted project folder run npm ci and npm test. For the first start on Linux or macOS run

    read -s -p "Choose administrator password " ADMIN_PASSWORD
    export ADMIN_PASSWORD
    npm start

On Windows PowerShell use

    $env:ADMIN_PASSWORD = Read-Host "Choose administrator password"
    npm start

Use a unique password of at least 10 characters. Visit http://localhost:3000 and sign in as admin. Later starts need only npm start. Run one process from the project directory. Restrict network access to trusted devices and use HTTPS for remote access. Sessions last eight hours. The Staff screen creates additional users. Account removal and password recovery currently require database maintenance.

## Counter setup

1. Set temple details and paper width in Settings. Replace sample portraits under Deities → Edit. Review prices and availability under Poojas.
2. Use New Bill to select a deity and add services. Add devotee details if needed. A saved Devotees entry can be retrieved by phone. Check cash or payment confirmation independently before saving. Payment buttons record the method only.
3. For printing choose the matching paper size in the browser, disable headers and footers and test margins. Use Save as PDF for digital copies.
4. Bookings support a single full payment through Collect. Enter donations and expenses separately. Review receipts in Bill History. Admins can cancel with a reason before closing.
5. Reports use Indian dates, whole rupees and Excel-compatible CSV. Day Closing locks that date permanently. Enter cash net of any opening float. Cashier history and dashboard cover their own receipts. Refresh if another user changes records.
6. Store temple.db and backups privately on durable storage. A snapshot runs on startup and hourly if none exists for the UTC date. Copy snapshots off-device regularly. Test restoration by stopping the server, preserving the current database, copying a snapshot to temple.db and restarting. Settings JSON exports exclude credentials and are for analysis only.

Designed for a small pilot. The server needs connectivity and stores the ledger as a single SQLite JSON record. No offline synchronization, payment gateway, multilingual UI or public booking portal. Obtain a security and accounting review before live financial use.
