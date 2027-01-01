const { Pool } = require("pg");
const { initial, change } = require("../public/model");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tables = {
  deities: "deities",
  services: "poojas",
  people: "devotees",
  bookings: "bookings",
};
const query = (sql, args) => pool.query(sql, args);
async function transaction(fn) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL search_path = temple, pg_catalog");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
async function save(c, table, row, update = false) {
  // Table names come exclusively from internal constants. Only the declared
  // PostgreSQL columns are read from the parameterized JSON object.
  let sql =
    "INSERT INTO " +
    table +
    " SELECT * FROM jsonb_populate_record(NULL::" +
    table +
    ", $1::jsonb)";
  if (update) {
    const cols = (
      await c.query(
        "SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped",
        [table],
      )
    ).rows.map((r) => r.attname);
    const pk = table === "settings" ? "singleton" : "id";
    sql +=
      " ON CONFLICT (" +
      pk +
      ") DO UPDATE SET " +
      cols
        .filter((k) => k !== pk)
        .map((k) => '"' + k + '"=excluded."' + k + '"')
        .join(",");
  }
  await c.query(sql, [JSON.stringify(row)]);
}
function catalog(c, key, x) {
  let row = { ...x };
  if (key === "services")
    row.deity = x.deity === "All" ? null : Number(x.deity);
  if (key === "services" || key === "deities") row.hidden = !!x.hidden;
  return save(c, tables[key], row, true);
}
async function init(makeAdmin) {
  await transaction(async (c) => {
    await c.query("LOCK TABLE settings IN EXCLUSIVE MODE");
    if ((await c.query("SELECT 1 FROM settings")).rowCount) return;
    if (!(await c.query("SELECT 1 FROM staff WHERE role='Admin'")).rowCount)
      await save(c, "staff", makeAdmin());
    let s = initial();
    await save(c, "settings", { ...s.settings, singleton: true, version: 0 });
    for (const k of ["deities", "services"])
      for (const x of s[k]) await catalog(c, k, x);
  });
}
async function state(req, u) {
  return transaction(async (c) => {
    const write = !["login", "read", "staff"].includes(req.action);
    const { singleton, version, ...settings } = (
      await c.query(
        "SELECT * FROM settings FOR " + (write ? "UPDATE" : "SHARE"),
      )
    ).rows[0];
    const rows = async (sql) =>
      (
        await c.query("SELECT to_jsonb(t) AS obj FROM (" + sql + ") t")
      ).rows.map((x) => x.obj);
    let s = { version, settings, payment: settings.payment };
    delete settings.payment;
    s.attendance = await rows("SELECT * FROM attendance ORDER BY id DESC");
    s.salaries = await rows("SELECT * FROM salaries ORDER BY id DESC");
    for (const [key, table] of Object.entries(tables))
      s[key] = await rows("SELECT * FROM " + table + " ORDER BY id");
    for (const p of s.services)
      p.deity = p.deity === null ? "All" : String(p.deity);
    s.records =
      await rows(`SELECT r.*,coalesce((SELECT jsonb_agg(to_jsonb(i)-'receipt'-'line' ORDER BY line)
 FROM bill_items i WHERE i.receipt=r.id),'[]'::jsonb) items FROM receipts r ORDER BY id DESC`);
    s.closings = await rows("SELECT * FROM day_closings ORDER BY date DESC");
    s.audit = await rows("SELECT * FROM audit_log ORDER BY version DESC");
    if (!write) return s;
    const { action: a, data: d } = req;
    change(s, req, u.name, u.role, u.permissions);
    await save(
      c,
      "settings",
      {
        ...s.settings,
        payment: s.payment,
        version: s.version,
        singleton: true,
      },
      true,
    );
    if (Object.hasOwn(tables, a))
      await catalog(c, a, s[a].find((x) => x.id === d.id) || s[a].at(-1));
    if (a === "attendance")
      await save(
        c,
        "attendance",
        s.attendance.find(
          (x) => x.employee === d.employee && x.period === d.period,
        ),
        true,
      );
    if (["salaries", "approve", "paid"].includes(a))
      await save(
        c,
        "salaries",
        a === "salaries"
          ? s.salaries.find(
              (x) => x.employee === d.employee && x.period === d.period,
            )
          : s.salaries.find((x) => x.id === d.id),
        true,
      );
    if (a === "close") await save(c, "day_closings", s.closings[0]);
    if (a === "linkSalary")
      await c.query("UPDATE receipts SET salary_id=$1 WHERE id=$2", [
        d.id,
        d.receipt,
      ]);
    if (a === "cancel") {
      const r = s.records.find((x) => x.id === d.id);
      await c.query("UPDATE receipts SET reason=$1 WHERE id=$2", [
        r.reason,
        r.id,
      ]);
      if (r.salary_id)
        await save(
          c,
          "salaries",
          s.salaries.find((x) => x.id === r.salary_id),
          true,
        );
      if (r.booking)
        await c.query("UPDATE bookings SET paid=0 WHERE id=$1", [r.booking]);
    }
    if (
      ["Bill", "Balance", "Donation", "Expense", "paid", "postSalary"].includes(
        a,
      )
    ) {
      const { items, ...r } = s.records[0];
      await save(c, "receipts", { ...r, dateOfPooja: r.dateOfPooja || null });
      for (const [i, item] of items.entries())
        await save(c, "bill_items", { ...item, receipt: r.id, line: i + 1 });
      if (a === "Balance")
        await c.query("UPDATE bookings SET paid=price WHERE id=$1", [
          r.booking,
        ]);
    }
    await save(c, "audit_log", { ...s.audit[0], version: s.version });
    return s;
  });
}
module.exports = {
  init,
  state,
  saveUser: ({ name, role, salt, hash, profile }, edit) =>
    query(
      edit
        ? "UPDATE temple.staff SET role=$2,salt=$3,hash=$4,profile=$5 WHERE name=$1"
        : "INSERT INTO temple.staff(name,role,salt,hash,profile) VALUES($1,$2,$3,$4,$5)",
      [name, role, salt, hash, profile],
    ),
  user: async (name) =>
    (await query("SELECT * FROM temple.staff WHERE name=$1", [name])).rows[0],
  staff: async () =>
    (await query("SELECT name,role,profile FROM temple.staff ORDER BY name"))
      .rows,
  end: () => pool.end(),
};
