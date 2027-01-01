const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1360, height: 850 } });
    p.on("pageerror", console.error);
    p.on("dialog", (d) => {
      console.log(d.message());
      d.accept();
    });
    p.setDefaultTimeout(2500);
    await p.route("http://localhost:3000/demo", (r) =>
      r.fulfill({ path: "../Om-Shakthi.html" }),
    );
    await p.goto("http://localhost:3000/demo");
    await p.waitForTimeout(850);
    await p.screenshot({ path: "../scratch/screen.jpg" });
    await p.waitForFunction(
      () => document.querySelector(".scene img")?.alt === "Durga",
      null,
      { timeout: 6500 },
    );
    await p.click(".toggle");
    await p.click(".prev");
    await p.click(".enter");
    await p.click("text=Fill demo admin");
    await p.click("dialog button.primary");
    await p.click(".tile");
    await p.click("text=Save without printing");
    await p.waitForSelector(".receipt");
    await p.reload();
    await p.click(".enter");
    await p.click("text=Fill demo admin");
    await p.click("dialog button.primary");
    await p.click("text=Bill History");
    await p.click("text=View");
    console.log(await p.innerText(".receipt"));
    await p.keyboard.press("Escape");
    for (let i = 0; i < 13; i++) await p.evaluate((i) => go(i), i);
    await p.evaluate(() => go(0));
    await p.setViewportSize({ width: 375, height: 800 });
    console.log(await p.evaluate(() => document.body.scrollWidth));
  } finally {
    await b.close();
  }
})();
