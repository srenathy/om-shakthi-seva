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
    await p.click("text=Fill demo admin");
    await p.click("dialog button.primary");
    await click("Staff");
    await click("Salaries");
    await click("+ Record salary");
    await p.waitForSelector("dialog button.primary");
    await p.keyboard.press("Escape");
    await click("Attendance");
    await click("+ Mark attendance");
    await click("+ Add staff");
    await fill("name", "T01");
    await fill("fullname", "Example");
    await fill("salary", "25000");
    await save();
    await save();
    await p.waitForSelector('td:has-text("Present")');
    await click("Edit");
    await p.selectOption("[name=status]", "Half day");
    await save();
    assert.equal(await p.locator("tbody tr").count(), 1);
    await click("Salaries");
    await click("+ Record salary");
    assert.equal(await p.inputValue("[name=amount]"), "25000");
    await fill("amount", "24500");
    await fill("period", "2025-03");
    assert.equal(await p.inputValue("[name=amount]"), "24500");
    await save();
    await click("Edit");
    await fill("amount", "24600");
    await save();
    await p.reload();
    await p.click(".enter");
    await p.click("text=Fill demo admin");
    await p.click("dialog button.primary");
    await click("Staff");
    await click("Attendance");
    await p.waitForSelector('td:has-text("Half day")');
    await click("Salaries");
    assert.equal(await p.locator("tbody tr").count(), 1);
    assert.match(await p.innerText("tbody"), /24,600/);
    await click("Approve");
    await click("Confirm approval");
    await click("Mark paid");
    await p.selectOption("[name=mode]", "Bank");
    await click("Confirm paid");
    await click("+ Record salary");
    await fill("period", "2025-03");
    await p.locator("[name=period]").blur();
    assert.ok(await p.locator("form button.primary").isDisabled());
    await p.keyboard.press("Escape");
    await click("Expenses");
    assert.match(await p.innerText("tbody"), /Staff salary · 2025-03/);
    assert.match(await p.innerText("tbody"), /24,600/);
    await p.reload();
    await p.click(".enter");
    await p.click("text=Fill demo admin");
    await p.click("dialog button.primary");
    await click("Expenses");
    assert.equal(await p.locator("tbody tr").count(), 1);
    assert.match(await p.innerText("tbody"), /Bank/);
    await click("Settings");
    await click("Payment settings");
    await fill("upi", "example@test");
    await p.setInputFiles("[name=photo]", "public/icon192.png");
    await save();
    await p.reload();
    await p.click(".enter");
    await p.click("text=Fill demo admin");
    await p.click("dialog button.primary");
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
