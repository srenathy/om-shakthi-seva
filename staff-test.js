const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(2000);
    p.on("pageerror", console.error);
    p.on("dialog", async (d) => {
      console.log(d.message());
      await d.accept();
    });
    await p.route("http://localhost:3000/demo", (r) =>
      r.fulfill({ path: "docs/index.html" }),
    );
    await p.goto("http://localhost:3000/demo");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const fill = (key, value) => p.fill("[name=" + key + "]", value);
    const save = () => p.click("form button.primary");
    await p.click(".enter");
    await click("Staff");
    await click("+ Add staff");
    await fill("name", "T01");
    await fill("fullname", "Example");
    await fill("salary", "25000");
    await save();
    await p.waitForSelector('td:has-text("Example")');
    await click("Attendance");
    await click("+ Mark attendance");
    await save();
    await p.waitForSelector('td:has-text("Present")');
    await click("Salaries");
    await click("+ Record salary");
    await save();
    await click("Approve");
    await click("Mark paid");
    await click("Settings");
    await click("Payment settings");
    await fill("upi", "example@test");
    await p.setInputFiles("[name=photo]", "public/icon192.png");
    await save();
    await p.reload();
    await p.click(".enter");
    await p.click(".tile");
    await click("UPI");
    await p.waitForSelector(".scan img");
    await click("Save without printing");
    await fill("reference", "SAMPLE01");
    await p.check("[name=confirmed]");
    await save();
    await p.waitForSelector(".receipt");
    assert.match(await p.innerText(".receipt"), /SAMPLE01/);
    console.log("Staff and QR checks passed");
  } finally {
    await browser.close();
  }
})();
