const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = process.env.DEMO || "http://127.0.0.1:3012";
const out = process.env.EVIDENCE || "test-results";
fs.mkdirSync(out, { recursive: true });

async function run(browser, width, height) {
  const record = [1440, 390].includes(width);
  const viewport = { width, height };
  const context = await browser.newContext({
    viewport,
    reducedMotion: "reduce",
    isMobile: width < 900,
    hasTouch: width < 900,
    recordVideo: record ? { dir: out, size: viewport } : undefined,
  });
  const p = await context.newPage();
  p.setDefaultTimeout(18000);
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) issues.push(r.url());
  });
  p.on("requestfailed", (r) =>
    issues.push(r.url() + " " + r.failure().errorText),
  );
  await p.addInitScript(() => {
    new MutationObserver((_, obs) => {
      if (document.querySelector(".recharts-area-curve")) {
        window.chartTime = performance.now();
        obs.disconnect();
      }
    }).observe(document, { subtree: true, childList: true });
  });
  p.on("request", (r) => {
    if (
      r.url().includes("/simulate") &&
      !r.url().startsWith(new URL(url).origin + "/api/simulate?")
    )
      issues.push(r.url());
  });
  const model = p.waitForResponse((r) => r.url().endsWith("/models/human.glb"));
  const simulation = () =>
    p.waitForResponse(
      (r) => r.url().includes("/simulate?") && r.status() === 200,
    );
  const first = simulation();
  await p.goto(url);
  const bytes = await (await model).body();
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const data = await (await first).json();
  await p.getByText("SciPy verified").waitFor();
  console.log(
    width,
    await p.evaluate(() => ({
      chartMs: window.chartTime,
      apiMs: performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/api/simulate")).duration,
    })),
  );
  await p.locator(".motion").waitFor();
  await p.locator("canvas").waitFor();
  const curve = p.locator(".recharts-area-curve");
  await curve.waitFor();
  const initial = await curve.getAttribute("d");
  assert.equal(data.time.length, 200);
  const peak = p.locator("dd").first();
  assert.ok((await peak.innerText()).includes(data.peak_value.toFixed(2)));
  const pause = async () => p.waitForTimeout(record ? 450 : 60);
  await pause();
  await p.screenshot({
    path: out + "/" + width + "x" + height + ".png",
    fullPage: true,
  });
  let last;
  for (const [name, value] of [
    ["Substance", "caffeine"],
    ["Body weight", "72"],
    ["Metabolic rate", "1.3"],
    ["Dosage", "650"],
    ["Age", "65"],
    ["Liver health", "0.8"],
  ]) {
    const next = simulation();
    const control =
      name === "Substance"
        ? p.locator("select")
        : p.getByRole("slider", { name, exact: true });
    await control.scrollIntoViewIfNeeded();
    if (name === "Substance") await p.locator("select").selectOption(value);
    else await control.fill(value);
    last = await (await next).json();
    await p.getByText("SciPy verified").waitFor();
    await pause();
  }
  assert.notEqual(initial, await curve.getAttribute("d"));
  assert.notEqual(last.peak_value, data.peak_value);
  assert.ok((await peak.innerText()).includes(last.peak_value.toFixed(2)));
  const slider = p.getByLabel("Simulation time");
  await slider.scrollIntoViewIfNeeded();
  await pause();
  await slider.fill("20");
  await p
    .locator(".state")
    .filter({ hasText: /above modeled/i })
    .waitFor();
  assert.ok(
    (await p.locator(".current").innerText()).includes(
      last.levels[20].toFixed(2),
    ),
  );
  assert.equal(
    await p.locator(".current").evaluate((el) => getComputedStyle(el).color),
    "rgb(255, 80, 88)",
  );
  await pause();
  await p.locator(".model").scrollIntoViewIfNeeded();
  await pause();
  await p.screenshot({
    path: out + "/" + width + "-selected.png",
    fullPage: true,
  });
  await slider.scrollIntoViewIfNeeded();
  await slider.fill("199");
  await p
    .locator(".state")
    .filter({ hasText: /at or below/i })
    .waitFor();
  await pause();
  await p.locator(".model").scrollIntoViewIfNeeded();
  await pause();
  assert.deepEqual(
    await p.evaluate(() => {
      const errors = [];
      if (document.documentElement.scrollWidth > innerWidth)
        errors.push("overflow");
      const rects = [...document.querySelectorAll(".dashboard>*")].map((el) =>
        el.getBoundingClientRect(),
      );
      rects.forEach((a, i) =>
        rects.slice(i + 1).forEach((b) => {
          if (
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top
          )
            errors.push("overlap");
        }),
      );
      for (const el of document.querySelectorAll("input,select,canvas,.plot")) {
        const r = el.getBoundingClientRect();
        if (
          r.width < 100 ||
          r.height < 44 ||
          r.left < 0 ||
          r.right > innerWidth
        )
          errors.push(el.tagName);
      }
      return errors;
    }),
    [],
  );
  assert.deepEqual(issues, []);
  await context.close();
  if (record)
    fs.renameSync(await p.video().path(), out + "/" + width + ".webm");
  console.log("PASS", width, height);
}

async function failures(browser) {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  let requests = 0;
  await p.route("**/simulate?*", async (route) => {
    requests++;
    if (requests === 1) {
      await p.waitForTimeout(1600);
      return route.fulfill({ status: 503 });
    }
    if (requests === 2) return route.fulfill({ json: { time: [] } });
    if (requests === 4) await p.waitForTimeout(1200);
    return route.continue().catch(() => {});
  });
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.getByText(/Browser calculated · checking/i).waitFor();
  await p.locator(".recharts-area-curve").waitFor();
  const before = await p.locator(".recharts-area-curve").getAttribute("d");
  await p.getByText(/HTTP 503/).waitFor();
  assert.ok(await p.locator(".state").innerText());
  await p.getByRole("slider", { name: "Simulation time" }).fill("20");
  await p
    .locator(".state")
    .filter({ hasText: /above modeled/i })
    .waitFor();
  await p.screenshot({ path: out + "/fallback.png", fullPage: true });
  await p.getByText("Retry").click();
  await p.getByText(/Invalid simulation response/).waitFor();
  await p.getByText("Retry").click();
  await p.getByText("SciPy verified").waitFor();
  const dose = p.getByRole("slider", { name: "Dosage", exact: true });
  await dose.fill("950");
  await p.waitForTimeout(400);
  for (const value of ["750", "200", "50"]) await dose.fill(value);
  await p.getByText("Never exceeded").waitFor();
  await p.waitForTimeout(1400);
  assert.equal(requests, 5);
  assert.equal(await p.locator(".cross strong").innerText(), "Never exceeded");
  await p.getByText("Rotate 3D").waitFor();
  assert.notEqual(
    before,
    await p.locator(".recharts-area-curve").getAttribute("d"),
  );
  await p.unroute("**/simulate?*");
  await p.route("**/simulate?*", (r) => r.abort("failed"));
  await dose.fill("1000");
  await p.getByText(/Cannot reach/).waitFor();
  assert.ok(parseFloat(await p.locator("dd").first().innerText()) > 12);
  await p.close();
  const noGL = await browser.newPage();
  await noGL.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.includes("webgl") ? null : original.call(this, name, ...args);
    };
  });
  await noGL.goto(url);
  await noGL.getByText(/3D view unavailable/).waitFor({ timeout: 7000 });
  await noGL.locator(".recharts-area-curve").waitFor();
  await noGL.getByRole("slider", { name: "Simulation time" }).fill("20");
  await noGL
    .locator(".state")
    .filter({ hasText: /above modeled/i })
    .waitFor();
  await noGL.close();
  console.log("PASS WebGL unavailable");
  console.log(
    "PASS loading, failure, invalid data, retry, debounce, stale request, reduced motion",
  );
}

(async () => {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const [w, h] of [
      [1440, 900],
      [390, 844],
      [1920, 1080],
      [1366, 768],
      [1024, 768],
      [768, 1024],
      [375, 667],
      [844, 390],
    ]) {
      if (
        !process.env.FAIL_ONLY &&
        (!process.env.WIDTH || process.env.WIDTH == w)
      )
        await run(browser, w, h);
    }
    if (!process.env.WIDTH) await failures(browser);
  } finally {
    await browser.close();
  }
})();
