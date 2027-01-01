const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const password = crypto.randomUUID();
const child = spawn(process.execPath, [require.resolve("./server")], {
  env: {
    ...process.env,
    PORT: 3099,
    DATABASE_URL: "",
    DB: ":memory:",
    ADMIN_PASSWORD: password,
  },
  stdio: "inherit",
});
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const demo of [true, false]) {
      const p = await b.newPage({ viewport: { width: 1360, height: 850 } });
      p.on("pageerror", console.error);
      p.setDefaultTimeout(3500);
      if (demo)
        await p.route("http://localhost:3099/demo", (r) =>
          r.fulfill({ path: "docs/index.html" }),
        );
      await p.goto("http://localhost:3099/" + (demo ? "demo" : ""));
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const fill = (k, v) => p.fill('dialog [name="' + k + '"]', v);
      await p.click(".enter");
      if (demo && process.env.PREVIEW)
        await p.screenshot({ path: process.env.PREVIEW });
      await fill("name", "admin");
      await fill("password", "wrong");
      await click("Sign in");
      await p.waitForSelector("dialog [role=alert]");
      await fill("password", demo ? "demo" : password);
      await click("Sign in");
      await click("Staff");
      await click("+ Add staff");
      await fill("name", "sample");
      await fill("fullname", "Sample");
      if (!demo) await fill("password", password);
      await click("Save");
      await click("Permissions");
      await p.locator('.rights input[value="0"]').uncheck();
      await click("Save permissions");
      await p.waitForSelector("text=Permissions saved for sample", {
        timeout: 3000,
      });
      await click("Sign out");
      await p.click(".enter");
      await fill("name", "sample");
      await fill("password", demo ? "demo" : password);
      await click("Sign in");
      await p.waitForSelector("aside");
      assert.equal(await p.locator("h1").innerText(), "Dashboard");
      assert.equal(await p.locator("aside").getByText("New Bill").count(), 0);
      await click("Sign out");
      await p.waitForSelector(".show");
      console.log(demo ? "Demo login passed" : "Server login passed");
      await p.close();
    }
  } finally {
    await b.close();
    child.kill();
  }
})();
