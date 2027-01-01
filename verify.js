const { spawn } = require("child_process"),
  assert = require("assert/strict"),
  password = crypto.randomUUID();
const dir = require("fs").mkdtempSync(
  require("path").join(require("os").tmpdir(), "temple-"),
);
let child = spawn(process.execPath, [require.resolve("./server")], {
  cwd: dir,
  env: {
    ...process.env,
    DATABASE_URL: "",
    ADMIN_PASSWORD: password,
    PORT: 3077,
  },
  stdio: "inherit",
});
let cookie = "";
async function post(action, data = {}, version = 0) {
  let r = await fetch("http://localhost:3077/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Temple": "1", cookie },
    body: JSON.stringify({ action, data, version }),
  });
  cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
  return r.json();
}
setTimeout(async () => {
  try {
    assert.equal(
      (await post("login", { name: "admin", password })).u.role,
      "Admin",
    );
    assert.equal(
      (await post("staff", { name: "test", password, role: "Cashier" })).staff
        .length,
      2,
    );
    await post("logout");
    assert.equal(
      (await post("login", { name: "test", password })).u.role,
      "Cashier",
    );
    assert.ok((await post("Expense", { mode: "Cash", amount: 500 })).error);
    assert.equal(
      (
        await post("Bill", {
          mode: "UPI",
          confirmed: true,
          reference: "TEST01",
          items: [{ service: 1, deity: 2, qty: 2 }],
        })
      ).s.records[0].amount,
      200,
    );
    assert.ok((await post("Donation", { mode: "Cash", amount: 1 })).error);
    const guest = await post("logout");
    assert.deepEqual(Object.keys(guest.s).sort(), ["deities", "settings"]);
    assert.ok((await post("login", { name: "test", password: "wrong" })).error);
    await post("login", { name: "admin", password });
    await post("staff", {
      name: "test",
      edit: true,
      role: "Cashier",
      permissions: [5],
    });
    await post("logout");
    const limited = await post("login", { name: "test", password });
    assert.deepEqual(limited.u.permissions, [5]);
    assert.equal(limited.s.records.length, 0);
    assert.equal(
      (
        await post(
          "Bill",
          { mode: "Cash", items: [{ service: 0, deity: 0, qty: 1 }] },
          limited.s.version,
        )
      ).error,
      "Access denied",
    );
    console.log("Server checks passed");
  } finally {
    child.kill();
  }
}, 900);
