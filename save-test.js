const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const kind of ["preview", "normal", "quota", "blocked"]) {
      const p = await b.newPage({ viewport: { width: 1480, height: 1024 } });
      p.setDefaultTimeout(2200);
      p.on("pageerror", (e) => console.log(e.message));
      if (kind === "quota" || kind === "blocked")
        await p.addInitScript((kind) => {
          Storage.prototype.setItem = function () {
            throw new DOMException("No space", "QuotaExceededError");
          };
          if (kind === "blocked")
            Object.defineProperty(window, "indexedDB", { value: undefined });
        }, kind);
      await p.route("http://localhost:3050/**", (r) =>
        r.request().url().endsWith("/preview")
          ? r.fulfill({
              contentType: "text/html",
              body: '<iframe width="1300" height="900" sandbox="allow-scripts allow-same-origin" src="/demo"></iframe>',
            })
          : r.fulfill({ path: "docs/index.html" }),
      );
      await p.goto(
        "http://localhost:3050/" + (kind === "preview" ? "preview" : "demo"),
      );
      const f = kind === "preview" ? p.frameLocator("iframe") : p;
      const click = (name) =>
        f.getByRole("button", { name, exact: true }).click();
      async function directory() {
        await f.locator(".enter").click();
        await click("Fill demo admin");
        await click("Sign in");
        await click("Staff");
      }
      await directory();
      await click("+ Add staff");
      await f.locator("[name=name]").fill("T09");
      await f.locator("[name=fullname]").fill("Sample staff");
      await f.locator("[name=salary]").fill("28000");
      await f.locator("[name=photo]").setInputFiles("public/icon192.png");
      await f.locator("form button.primary").click();
      if (kind === "blocked") {
        assert.ok(await f.locator("dialog[open]").count());
        assert.match(await f.locator("dialog").innerText(), /storage/i);
      } else {
        await f.locator('td:has-text("Sample staff")').waitFor();
        await p.reload();
        await directory();
        await click("Edit");
        assert.equal(await f.locator("[name=salary]").inputValue(), "28000");
        await f.locator("[name=fullname]").fill("Updated staff");
        await f.locator("form button.primary").click();
        await f.locator('td:has-text("Updated staff")').waitFor();
        await p.reload();
        await directory();
        assert.equal(await f.locator("tbody tr").count(), 1);
        assert.match(await f.locator("tbody").innerText(), /Updated staff/);
      }
      console.log(kind, "passed");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
