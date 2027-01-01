# Om Shakthi Seva

For a trial open Om-Shakthi.html in a browser that permits local storage. Use fictitious data. It saves to that browser only, will accept the public practice credentials and will lose data if storage is cleared. Rebuild with node bundle.js after installing dependencies.

## Server edition

Use Node.js 24. From the extracted project folder run npm ci and npm test. For the first start on Linux or macOS run

    read -s -p "Choose administrator password " ADMIN_PASSWORD
    export ADMIN_PASSWORD
    npm start

On Windows PowerShell use

    $env:ADMIN_PASSWORD = Read-Host "Choose administrator password"
    npm start

Use a unique password of at least 10 characters. Visit http://localhost:3000 and select Billing & admin. Sign in as admin using the initial administrator password. Later starts need only npm start. Run one process from the project directory. Restrict network access to trusted devices and use HTTPS for remote access. Sessions last eight hours. The Staff screen creates additional users. Account removal and password recovery currently require database maintenance.

## Counter setup

1. Set temple details and paper width in Settings. Replace sample portraits under Deities → Edit. Review prices and availability under Poojas.
2. Use New Bill to select a deity and add services. Add devotee details if needed. A saved Devotees entry can be retrieved by phone. Check cash or payment confirmation independently before saving. Payment buttons record the method only.
3. For printing choose the matching paper size in the browser, disable headers and footers and test margins. Use Save as PDF for digital copies.
4. Bookings support a single full payment through Collect. Enter donations and expenses separately. Review receipts in Bill History. Admins can cancel with a reason before closing.
5. Reports use Indian dates, whole rupees and Excel-compatible CSV. Day Closing locks that date permanently. Enter cash net of any opening float. Cashier history and dashboard cover their own receipts. Refresh if another user changes records.
6. Store temple.db and backups privately on durable storage. A snapshot runs on startup and hourly if none exists for the UTC date. Copy snapshots off-device regularly. Test restoration by stopping the server, preserving the current database, copying a snapshot to temple.db and restarting. Settings JSON exports exclude credentials and are for analysis only.

Designed for a small pilot. The server needs connectivity and stores the ledger as a single SQLite JSON record. No offline synchronization, payment gateway, multilingual UI or public booking portal. Obtain a security and accounting review before live financial use.

## PostgreSQL for shared billing

Use Node 24 with PostgreSQL 15 or newer. Use a dedicated empty database and a private backend connection. For remote connections enable verified TLS. Keep the URL and administrator password in server secrets. Never include either in docs, browser code or GitHub Pages.

1. Install dependencies with `npm ci`. Set `DATABASE_URL` in the server environment.
2. Run `node database/setup.js` with schema creation privileges or execute `database/schema.sql` in your database SQL editor. The schema is named `temple`. For separate runtime credentials grant schema usage, table SELECT, INSERT and UPDATE and view SELECT only to the backend role.
3. Set `ADMIN_PASSWORD` for initial setup and run `npm start`. The first launch initializes admin, temple settings, six deities and nine sample poojas. Confirm prices before use. Use one application instance because sessions are in memory.
4. Configure PostgreSQL backups and restore tests with your database provider. SQLite snapshots only run in SQLite mode. Without DATABASE_URL the app uses SQLite. Switching databases does not copy existing data. Reconcile and migrate any existing records before switching a live counter.

The receipts table covers bills, booking collections, donations and expenses with one payment per receipt. The daily_totals view excludes cancellations. The API locks the settings row and checks its version for each write. Use the API for financial operations so day locks and audit entries are enforced. The API reads the full ledger per operation and is intended for a small installation.

Run `npm test` for the original SQLite edition. To test PostgreSQL, point `TEST_DATABASE_URL` at a separate empty disposable database and run `node database/test.js`. The test leaves sample data in that database.

## Staff and UPI update

Before updating an existing PostgreSQL installation, back up the database and run `node database/setup.js` with the database owner's connection. Restart the server with the updated code. SQLite adds the profile column on startup.

In Billing & admin → Staff, the username is the permanent staff ID. An administrator can edit profiles, reset passwords, deactivate accounts and mark attendance. Re-entering the same date updates attendance. Record a salary once per employee per month. Admins and managers approve it. Admins mark it paid after an external payout and select the payment method. This records the expense automatically. Review earlier unlinked payments under Expenses. Link matching expenses or create a missing entry only on an open date. Cashiers can collect payments. Accountants enter expenses and review reports. Priests see the booking schedule. Managers review reports and salary approvals. In the demo use fictitious records only.

Under Settings → Payment settings enter the merchant, bank and UPI ID. Upload the actual payment QR, test it in a UPI app and verify the recipient. This is a static image. The software cannot check that the QR matches the typed ID or verify bank transfers. For bills, donations and booking balances select UPI, independently check the bank credit and enter the UTR before confirming. Before a QR is configured manual UPI collection is available. Select Disabled to stop UPI collections.

## Staff login and permissions

The slideshow is public. Only the temple name and visible deity images and labels are served to signed-out visitors. Select Billing & admin to open the staff login.

- In the standalone HTML and GitHub Pages demo use admin and the practice password demo. Active staff IDs use the same practice password. Anyone can open the demo data. Never use real credentials or private information there.
- On the Node server use the password configured during first startup. Under Staff → Add staff choose a unique staff ID, an individual password and a role. Under Staff → Permissions customize a non-admin account and save. Role defaults can be restored. Editing the role resets its permissions. Account changes invalidate the affected staff sessions.
- Admin accounts have unrestricted access. Day closing, account administration and temple settings remain admin-only. The salary permission grants review and approval. Financial reports, dashboard and history expose transactions, limited to own entries for cashiers. A priest's booking access is schedule-only.
- Use Sign out to clear the counter and return to the slideshow before changing staff. Never leave an authenticated browser unattended.
