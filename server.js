const express = require("express"),
  app = express(),
  { DatabaseSync } = require("node:sqlite"),
  crypto = require("node:crypto"),
  { initial, change, check } = require("./public/model");
const pg = process.env.DATABASE_URL ? require("./database/postgres") : null;
const db = pg ? null : new DatabaseSync(process.env.DB || "temple.db"),
  sessions = new Map();
if (db)
  db.exec(
    "CREATE TABLE IF NOT EXISTS state(data TEXT); CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,role TEXT,salt TEXT,hash TEXT)",
  );
function credentials(name, password, role) {
  check(
    name?.trim() &&
      password?.length >= 10 &&
      ["Admin", "Cashier"].includes(role),
    "Use a name and at least 10 password characters",
  );
  let salt = crypto.randomUUID();
  return {
    name,
    role,
    salt,
    hash: crypto.scryptSync(password, salt, 64).toString("hex"),
  };
}
function add(name, password, role) {
  const record = credentials(name, password, role);
  if (pg) return pg.add(record);
  db.prepare("INSERT INTO users VALUES(?,?,?,?)").run(...Object.values(record));
}
const read = () => JSON.parse(db.prepare("SELECT data FROM state").get().data);
if (db && !db.prepare("SELECT * FROM users").get()) {
  if (!process.env.ADMIN_PASSWORD)
    throw Error("Set ADMIN_PASSWORD to at least 10 characters for first start");
  add("admin", process.env.ADMIN_PASSWORD, "Admin");
  db.prepare("INSERT INTO state VALUES(?)").run(JSON.stringify(initial()));
}
app.use(express.static("public"), express.json({ limit: "12mb" }));
app.get("/icons.js", (q, r) =>
  r.sendFile(__dirname + "/node_modules/lucide/dist/umd/lucide.min.js"),
);
app.get("/font.woff2", (q, r) =>
  r.sendFile(
    __dirname +
      "/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  ),
);
app.post(
  "/api",
  require("express-rate-limit").rateLimit({
    windowMs: 60000,
    limit: 20,
    skip: (q) => q.body?.action !== "login",
  }),
  async (q, r) => {
    r.set("Cache-Control", "no-store");
    try {
      check(q.get("X-Temple") === "1");
      let { action, data } = q.body,
        key = q.headers.cookie?.match(/(?:^|; )temple=([^;]+)/)?.[1],
        u = sessions.get(key);
      if (action === "login") {
        let row = pg
          ? await pg.user(data.name)
          : db.prepare("SELECT * FROM users WHERE name=?").get(data.name);
        check(
          row &&
            crypto.timingSafeEqual(
              Buffer.from(row.hash, "hex"),
              crypto.scryptSync(data.password, row.salt, 64),
            ),
          "Incorrect login",
        );
        key = crypto.randomUUID();
        u = { name: row.name, role: row.role, until: Date.now() + 8 * 3600000 };
        sessions.set(key, u);
        r.cookie("temple", key, {
          httpOnly: true,
          sameSite: "strict",
          secure: q.secure || q.get("x-forwarded-proto") === "https",
        });
      }
      if (action === "logout") sessions.delete(key);
      if (!sessions.has(key) || u.until < Date.now()) return r.json({});
      let s;
      if (action === "staff") {
        check(u.role === "Admin");
        await add(data.name, data.password, data.role);
      }
      s = pg ? await pg.state(q.body, u) : read();
      if (db && !["login", "read", "staff"].includes(action)) {
        change(s, q.body, u.name, u.role);
        db.prepare("UPDATE state SET data=?").run(JSON.stringify(s));
      }
      if (u.role === "Cashier") {
        s.records = s.records.filter((x) => x.user === u.name);
        s.audit = [];
        s.closings = [];
      }
      r.json({
        s,
        u,
        staff:
          u.role === "Admin"
            ? pg
              ? await pg.staff()
              : db.prepare("SELECT name,role FROM users").all()
            : [],
      });
    } catch (e) {
      r.json({
        error:
          pg && e.code
            ? "Database operation failed. Check entries and retry."
            : e.message,
      });
    }
  },
);

function backup() {
  const fs = require("node:fs");
  fs.mkdirSync("backups", { recursive: true, mode: 0o700 });
  const path = "backups/" + new Date().toISOString().slice(0, 10) + ".db";
  if (!fs.existsSync(path)) db.exec("VACUUM INTO '" + path + "'");
}
async function start() {
  if (pg)
    await pg.init(() =>
      credentials("admin", process.env.ADMIN_PASSWORD, "Admin"),
    );
  else {
    backup();
    setInterval(backup, 3600000);
  }
  app.listen(process.env.PORT || 3000, "0.0.0.0");
}
start();
