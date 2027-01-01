const express = require("express"),
  app = express(),
  { DatabaseSync } = require("node:sqlite"),
  crypto = require("node:crypto"),
  {
    initial,
    change,
    check,
    roles,
    profile,
    grants,
    publicView,
    restrict,
  } = require("./public/model");
const pg = process.env.DATABASE_URL ? require("./database/postgres") : null;
const db = pg ? null : new DatabaseSync(process.env.DB || "temple.db"),
  sessions = new Map();
if (db)
  db.exec(
    "CREATE TABLE IF NOT EXISTS state(data TEXT); CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,role TEXT,salt TEXT,hash TEXT)",
  );
if (
  db &&
  !db
    .prepare("PRAGMA table_info(users)")
    .all()
    .some((x) => x.name === "profile")
)
  db.exec("ALTER TABLE users ADD COLUMN profile TEXT");
const findUser = async (name) => {
  if (pg) return pg.user(name);
  const row = db.prepare("SELECT * FROM users WHERE name=?").get(name);
  if (row) row.profile = JSON.parse(row.profile || "{}");
  return row;
};
function credentials(name, password, role) {
  check(
    name?.trim() && password?.length >= 10 && roles.includes(role),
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

  db.prepare("INSERT INTO users(name,role,salt,hash) VALUES(?,?,?,?)").run(
    ...Object.values(record),
  );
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
        let row = await findUser(data.name);
        check(
          row &&
            row.profile?.status !== "Inactive" &&
            crypto.timingSafeEqual(
              Buffer.from(row.hash, "hex"),
              crypto.scryptSync(data.password, row.salt, 64),
            ),
          "Incorrect login",
        );
        sessions.delete(key);
        key = crypto.randomUUID();
        u = {
          name: row.name,
          role: row.role,
          permissions: grants(row.role, row.profile?.permissions),
          until: Date.now() + 8 * 3600000,
        };
        sessions.set(key, u);
        r.cookie("temple", key, {
          httpOnly: true,
          sameSite: "strict",
          secure: q.secure || q.get("x-forwarded-proto") === "https",
        });
      }
      if (action === "logout" || !u || u.until < Date.now()) {
        sessions.delete(key);
        if (action === "logout") r.clearCookie("temple");
        const state = pg ? await pg.state({ action: "read" }, {}) : read();
        return r.json({ s: publicView(state) });
      }
      const account = await findUser(u.name);
      if (!account || account.profile?.status === "Inactive") {
        sessions.delete(key);
        return r.json({});
      }
      u.role = account.role;
      u.permissions = grants(account.role, account.profile?.permissions);

      let s;
      if (action === "staff") {
        check(u.role === "Admin");
        const info = profile(data),
          old = await findUser(data.name);
        check(
          !!old === !!data.edit,
          "Check username. This account may already exist.",
        );
        check(
          data.name !== u.name ||
            (data.role === "Admin" && data.status !== "Inactive"),
          "Keep your own admin account active",
        );
        const record = {
          ...(old && !data.password
            ? old
            : credentials(data.name, data.password, data.role)),
          ...info,
        };
        if (pg) await pg.saveUser(record, !!old);
        else
          db.prepare(
            old
              ? "UPDATE users SET role=?,salt=?,hash=?,profile=? WHERE name=?"
              : "INSERT INTO users(role,salt,hash,profile,name) VALUES(?,?,?,?,?)",
          ).run(
            record.role,
            record.salt,
            record.hash,
            JSON.stringify(info.profile),
            record.name,
          );
        for (const [token, session] of sessions)
          if (session.name === data.name && token !== key)
            sessions.delete(token);
      }
      s = pg ? await pg.state(q.body, u) : read();
      if (db && !["login", "read", "staff"].includes(action)) {
        change(s, q.body, u.name, u.role, u.permissions);
        db.prepare("UPDATE state SET data=?").run(JSON.stringify(s));
      }
      restrict(s, u);
      const staff =
        u.role !== "Admin"
          ? []
          : pg
            ? await pg.staff()
            : db
                .prepare("SELECT name,role,profile FROM users ORDER BY name")
                .all()
                .map((x) => ({ ...x, profile: JSON.parse(x.profile || "{}") }));
      r.json({ s, u, staff });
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
