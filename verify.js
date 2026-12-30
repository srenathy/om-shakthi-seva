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
    console.log("Server checks passed");
  } finally {
    child.kill();
  }
}, 900);
