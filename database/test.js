// Run only against a fresh, disposable PostgreSQL database.
const assert = require("node:assert/strict");
const { Client } = require("pg");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: wait } = require("node:timers/promises");
async function test() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw Error("Set TEST_DATABASE_URL to a new empty test database");
  const c = new Client({ connectionString: url });
  await c.connect();
  let child;
  try {
    assert.equal(
      (await c.query("SELECT to_regnamespace('temple') AS existing")).rows[0]
        .existing,
      null,
    );
    await c.query(
      require("node:fs").readFileSync(__dirname + "/schema.sql", "utf8"),
    );
    const password = crypto.randomUUID();
    child = spawn(process.execPath, [require.resolve("../server")], {
      env: {
        ...process.env,
        DATABASE_URL: url,
        ADMIN_PASSWORD: password,
        PORT: 3098,
      },
      stdio: "inherit",
    });
    let cookie = "",
      version = 0;
    async function post(action, data = {}, v = version) {
      const r = await fetch("http://127.0.0.1:3098/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Temple": "1",
          cookie,
        },
        body: JSON.stringify({ action, data, version: v }),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      const result = await r.json();
      if (result.s) version = result.s.version;
      return result;
    }
    for (let i = 0; i < 50; i++) {
      try {
        await post("read");
        break;
      } catch {
        await wait(100);
      }
    }
    async function ok(a, d) {
      const r = await post(a, d);
      assert.ok(r.s, r.error);
      return r.s;
    }
    let s = await ok("login", { name: "admin", password });
    assert.equal(s.services.length, 9);
    await ok("staff", { name: "cashier", role: "Cashier", password });
    await ok("staff", {
      name: "cashier",
      edit: true,
      role: "Cashier",
      fullname: "Sample",
    });
    await ok("attendance", {
      employee: "cashier",
      period: "2026-01-10",
      status: "Present",
    });
    const pay = await ok("salaries", {
      employee: "cashier",
      period: "2026-01",
      amount: 100,
    });
    await ok("attendance", {
      employee: "cashier",
      period: "2026-01-10",
      status: "Leave",
    });
    await ok("salaries", {
      employee: "cashier",
      period: "2026-02",
      amount: 200,
    });
    await ok("salaries", { ...pay.salaries[0], amount: 150 });
    await ok("approve", { id: pay.salaries[0].id });
    await ok("paid", { id: pay.salaries[0].id, mode: "Bank" });
    assert.ok(
      (await post("paid", { id: pay.salaries[0].id, mode: "Bank" })).error,
    );
    await ok("payment", {
      merchant: "Temple",
      bank: "Test",
      upi: "sample@test",
      status: "Enabled",
      image: "data:image/png;base64,AA==",
    });
    const loaded = await ok("read");
    assert.equal(loaded.records[0].salary_id, pay.salaries[0].id);
    assert.equal(loaded.records[0].amount, 150);
    assert.equal(loaded.records[0].type, "Expense");
    assert.equal(loaded.payment.upi, "sample@test");
    assert.equal(loaded.salaries[1].status, "Paid");
    assert.equal(loaded.attendance[0].status, "Leave");
    assert.equal(loaded.attendance.length, 1);
    assert.deepEqual(
      loaded.salaries.map((x) => x.amount),
      [200, 150],
    );
    assert.ok(
      (await post("salaries", { ...pay.salaries[0], amount: 1 })).error,
    );
    await ok("people", { name: "Sample", phone: "000" });
    let bill = {
      mode: "Cash",
      items: [{ service: 0, deity: 0, qty: 2 }],
      dateOfPooja: "",
    };
    const concurrent = await Promise.all([
      post("Bill", bill),
      post("Bill", bill),
    ]);
    assert.equal(concurrent.filter((r) => r.s).length, 1);
    await ok("services", { ...s.services[0], price: 75 });
    s = await ok("bookings", {
      name: "Test",
      date: "2027-01-01",
      time: "09:00",
      status: "Confirmed",
      service: "Archana",
      price: 75,
    });
    await ok("Balance", {
      booking: s.bookings[0].id,
      mode: "UPI",
      confirmed: true,
      reference: "TEST01",
    });
    s = await ok("read");
    assert.equal(s.bookings[0].paid, 75);
    assert.equal(s.records[1].items[0].price, 50);
    await ok("cancel", { id: s.records[0].id, reason: "test" });
    await ok("Donation", { amount: 50, mode: "Cash", category: "General" });
    await ok("Expense", { amount: 25, mode: "Cash", category: "Flowers" });
    await ok("close", { counted: 125 });
    s = await ok("read");
    assert.equal(s.closings[0].expected, 125);
    assert.equal(s.bookings[0].paid, 0);
    assert.equal((await post("Bill", bill)).error, "Day already closed");
    assert.equal(
      (await c.query("SELECT sum(net_inr) net FROM temple.daily_totals"))
        .rows[0].net,
      "-25",
    );
    console.log("PostgreSQL integration passed");
  } finally {
    child?.kill();
    await c.end();
  }
}
test();
