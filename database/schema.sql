BEGIN;
CREATE SCHEMA IF NOT EXISTS temple;
REVOKE ALL ON SCHEMA temple FROM PUBLIC;
SET LOCAL search_path = temple, pg_catalog;

CREATE TABLE IF NOT EXISTS staff (
  name text PRIMARY KEY CHECK (btrim(name) <> ''),
  role text NOT NULL CHECK (role IN ('Admin','Cashier')),
  salt text NOT NULL,
  hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  name text NOT NULL, prefix text NOT NULL, address text, phone text,
  paper text NOT NULL CHECK (paper IN ('58mm','80mm','A4'))
);
CREATE TABLE IF NOT EXISTS deities (
  id integer PRIMARY KEY, name text NOT NULL, image text NOT NULL,
  hidden boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS poojas (
  id integer PRIMARY KEY, name text NOT NULL, price integer NOT NULL CHECK(price > 0),
  deity integer REFERENCES deities(id), -- NULL means all deities
  hidden boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS devotees (
  id integer PRIMARY KEY, name text NOT NULL, phone text, address text,
  gothra text, star text, rashi text
);
CREATE INDEX IF NOT EXISTS devotees_phone ON devotees(phone);
CREATE TABLE IF NOT EXISTS bookings (
  id integer PRIMARY KEY, name text NOT NULL, phone text, service text NOT NULL,
  date date NOT NULL, time time NOT NULL,
  status text NOT NULL CHECK(status IN ('Pending','Confirmed','Completed','Cancelled')),
  price integer NOT NULL CHECK(price > 0), paid integer NOT NULL DEFAULT 0,
  CHECK (paid BETWEEN 0 AND price AND (status <> 'Cancelled' OR paid = 0))
);
CREATE INDEX IF NOT EXISTS bookings_schedule ON bookings(date,time);
-- One payment per receipt. Donations and expenses use the same numbering
-- and cancellation rules as bills. All monetary values are whole INR.
CREATE TABLE IF NOT EXISTS receipts (
  id integer PRIMARY KEY, number text UNIQUE NOT NULL,
  date date NOT NULL, stamp timestamptz NOT NULL, "user" text NOT NULL REFERENCES staff(name),
  type text NOT NULL CHECK(type IN ('Bill','Donation','Expense','Balance')),
  mode text NOT NULL CHECK(mode IN ('Cash','UPI','Bank','Card')),
  amount integer NOT NULL CHECK(amount > 0),
  booking integer REFERENCES bookings(id), CHECK((type='Balance') = (booking IS NOT NULL)),
  category text, name text, phone text, gothra text, star text, rashi text,
  "dateOfPooja" date, settings jsonb NOT NULL, reason text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking_payment ON receipts(booking)
  WHERE booking IS NOT NULL AND reason='';
CREATE INDEX IF NOT EXISTS receipts_reporting ON receipts(date,type,mode);
CREATE TABLE IF NOT EXISTS bill_items (
  receipt integer REFERENCES receipts(id), line integer CHECK(line>0),
  PRIMARY KEY(receipt,line),
  pooja_id integer NOT NULL REFERENCES poojas(id),
  deity_id integer NOT NULL REFERENCES deities(id),
  name text NOT NULL, deity text NOT NULL,
  price integer NOT NULL CHECK(price>0), qty integer NOT NULL CHECK(qty BETWEEN 1 AND 999)
);
CREATE TABLE IF NOT EXISTS day_closings (
  date date PRIMARY KEY, "user" text NOT NULL REFERENCES staff(name),
  expected bigint NOT NULL, counted bigint NOT NULL CHECK(counted >= 0)
);
CREATE TABLE IF NOT EXISTS audit_log (
  version integer PRIMARY KEY, stamp timestamptz NOT NULL, "user" text NOT NULL REFERENCES staff(name),
  action text NOT NULL, target integer NOT NULL
);
CREATE OR REPLACE VIEW daily_totals AS
SELECT date, mode, sum(CASE WHEN type='Expense' THEN -amount ELSE amount END) AS net_inr,
       sum(CASE WHEN type='Donation' THEN amount ELSE 0 END) AS donations_inr,
       sum(CASE WHEN type='Expense' THEN amount ELSE 0 END) AS expenses_inr
FROM receipts WHERE reason='' GROUP BY date,mode;
ALTER TABLE staff DROP CONSTRAINT IF EXISTS staff_role_check;
ALTER TABLE staff ADD CONSTRAINT staff_role_check CHECK(role IN ('Admin','Cashier','Manager','Priest','Accountant'));
ALTER TABLE staff ADD COLUMN IF NOT EXISTS profile jsonb;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS payment jsonb;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS reference text;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS confirmed boolean;
CREATE UNIQUE INDEX IF NOT EXISTS active_upi_reference ON receipts(reference) WHERE reason='';
CREATE TABLE IF NOT EXISTS attendance(
 id integer PRIMARY KEY, employee text NOT NULL REFERENCES staff(name),
 period date NOT NULL, status text NOT NULL, UNIQUE(employee,period)
);
CREATE TABLE IF NOT EXISTS salaries(
 id integer PRIMARY KEY, employee text NOT NULL REFERENCES staff(name),
 period text NOT NULL, amount integer NOT NULL CHECK(amount>0),
 status text NOT NULL CHECK(status IN ('Pending','Approved','Paid')),
 approver text REFERENCES staff(name), paid_on date, UNIQUE(employee,period)
);
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS salary_id integer REFERENCES salaries(id);
CREATE UNIQUE INDEX IF NOT EXISTS active_salary_expense ON receipts(salary_id)
  WHERE salary_id IS NOT NULL AND reason='';
COMMIT;
