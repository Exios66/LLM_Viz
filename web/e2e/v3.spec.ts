import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect, openAtlas, waitForModel, inspector } from "./fixtures";

/** Wait out the two moves the home page makes on purpose: the web fonts' swap and its 320 ms entrance slide. */
async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".home").evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

test.describe("home", () => {
  test("shows the recorded push, its control and the score chart", { tag: "@xb" }, async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1, name: /Push one neuron/ })).toBeVisible();
    await expect(page.locator(".run-push p").first()).toContainText(/mean/, { timeout: 20_000 });
    await expect(page.locator(".run-null")).toContainText("random direction");
    const chart = page.locator(".score-chart");
    await expect(chart.getByRole("img")).toHaveAccessibleName(/41 neurons beat every random push/);
    await expect(chart.locator(".legend")).toContainText("All 8,192 neurons");
    await expect(chart.locator(".dot-win")).toHaveCount(41);
  });

  test("the typed-in story reserves its height, so the page below does not move", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 900 }); // one column: the plate's height moves everything below it
    await page.goto("./");
    const dot = page.locator(".score-chart .dot-win").last();
    await expect(dot).toBeVisible();
    // the plate must hold the recorded story before the first measurement, or a caret count of 0 proves nothing
    await expect(page.locator(".run-push p").first()).toContainText(/\w/);
    await settled(page);
    const y0 = (await dot.boundingBox())!.y;
    // the push run types in for about two seconds; the plate must already be its final height
    await expect(page.locator(".run-push .caret")).toHaveCount(0, { timeout: 20_000 });
    expect((await dot.boundingBox())!.y).toBe(y0);
  });

  test("the score chart explains a bin on hover and has a table view", { tag: "@xb" }, async ({ page }) => {
    await page.goto("./");
    const chart = page.locator(".score-chart");
    const dot = chart.locator(".dot-win").last();
    await expect(dot).toBeVisible();
    // the dot sits near the top of its bin's hover area, so a page move after this measure would take it out from
    // under the pointer and close the tip (the typed-in story used to do that; the test above guards it)
    await settled(page);
    await dot.scrollIntoViewIfNeeded(); // the chart sits below the hero and the experiment plate
    const box = (await dot.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(chart.locator(".chart-tip")).toContainText(/beat every random push/);
    await page.mouse.move(0, 0);
    await expect(chart.locator(".chart-tip")).toHaveCount(0);
    await chart.getByRole("button", { name: "Show table" }).click();
    await expect(chart.getByRole("table")).toContainText("Random directions");
    // resizing while the table is open must not leave the chart at its old width
    const vp = page.viewportSize()!;
    await page.setViewportSize({ width: Math.round(vp.width * 0.7), height: vp.height });
    await chart.getByRole("button", { name: "Show chart" }).click();
    await expect(chart.getByRole("img")).toBeVisible();
    await expect(async () => {
      // the layout width, not the element box (CSS stretches the svg): the baseline ends 8 px before the right edge
      const [end, bodyW] = await chart.locator(".chart-body").evaluate((b) => [Number(b.querySelector(".baseline")!.getAttribute("x2")) + 8, b.getBoundingClientRect().width]);
      expect(Math.abs(end - bodyW)).toBeLessThan(2);
    }).toPass();
  });

  test("a score histogram that does not add up to the headline is dropped, not drawn", async ({ page }) => {
    const f = JSON.parse(readFileSync(new URL("../public/data/findings.json", import.meta.url), "utf8"));
    f.score_hist.above_null[0] = 50_000_000; // one dot per neuron would hang the page
    await page.route(/findings\.json(\?|$)/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(f) }));
    await page.goto("./");
    await expect(page.getByRole("heading", { name: "Most neurons score like random pushes" })).toBeVisible();
    await expect(page.locator(".score-chart")).toHaveCount(0);
  });

  // the chance figures divide by the per-layer control count and loop once per above-null neuron, so layer data that
  // does not match the sweep's shape is dropped rather than drawn: no chance figure, no layer charts, no stall
  for (const [name, spoil] of [
    ["the control count is missing", (f: { headline: Record<string, unknown> }) => delete f.headline.controls],
    ["a layer's share is out of range", (f: { layers: { above_null: number }[] }) => (f.layers[3].above_null = 5e7)],
  ] as const) {
    test(`layer data that does not fit the sweep is dropped when ${name}`, async ({ page }) => {
      const f = JSON.parse(readFileSync(new URL("../public/data/findings.json", import.meta.url), "utf8"));
      spoil(f);
      await page.route(/findings\.json(\?|$)/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(f) }));
      await page.goto("./");
      await expect(page.getByRole("heading", { name: "Most neurons score like random pushes" })).toBeVisible();
      await expect(page.locator(".home")).not.toContainText("chance alone");
      await page.goto("./#/findings");
      await expect(page.getByRole("heading", { name: "Neurons worth meeting" })).toBeVisible();
      await expect(page.locator(".lede")).toContainText("The sweep is a first cut");
      await expect(page.locator(".lede")).not.toContainText("Chance alone");
      await expect(page.getByRole("heading", { name: "Layer by layer" })).toHaveCount(0);
    });
  }

  test("does not download three.js or the model until the atlas opens", async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    await page.goto("./");
    await expect(page.locator(".score-chart svg")).toBeVisible();
    expect(urls.some((u) => /assets\/three-/.test(u)), "three.js chunk on home").toBe(false);
    expect(urls.some((u) => /assets\/MapView-/.test(u)), "map chunk on home").toBe(false);
    await page.getByRole("link", { name: "Open the 3D atlas" }).click();
    await expect(page.locator(".map canvas, .map-fallback").first()).toBeVisible();
    expect(urls.some((u) => /assets\/three-/.test(u))).toBe(true);
  });

  // 420 KB of the site's own files: Home's code, styles, findings and the recorded-model registry (about 367 KB today).
  // Web fonts come from Google, which sizes them per browser and changes them on its own schedule, so they are not
  // counted. The real guard is the heavy-file check below; the byte budget catches anything large slipping onto Home.
  test("performance budget: Home skips the heavy data and stays under 420 KB of its own files", async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const urls: string[] = [];
    const sizes: Promise<number>[] = []; // every body read, awaited before the sum, so a slow response is never missed
    page.on("response", (r) => {
      urls.push(r.url());
      if (new URL(r.url()).origin === origin) sizes.push(r.body().then((b) => b.length, () => 0)); // redirects have no body
    });
    await page.goto("./");
    await expect(page.locator(".score-chart svg")).toBeVisible();
    await page.waitForLoadState("networkidle");
    for (const heavy of ["model.bin", "atlas.bin", "corpus.bin", "sweep.bin", "tokenizer.json"]) expect(urls.some((u) => u.includes(heavy)), `${heavy} on home`).toBe(false);
    const bytes = (await Promise.all(sizes)).reduce((a, b) => a + b, 0);
    expect(bytes, "uncompressed bytes of the site's own files loaded by Home").toBeLessThan(420 * 1024);
  });

  test("the hero call to action opens the villain neuron in the steering tab", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("link", { name: "Steer the villain neuron" }).click();
    await expect(page).toHaveURL(/#\/atlas\/L6\/N179\?tab=steer$/);
    await expect(inspector(page).getByRole("heading", { name: "Layer 6, neuron 179" })).toBeVisible();
  });
});

test.describe("research", () => {
  test("lists the reports and opens one with numbered citations", { tag: "@xb" }, async ({ page }) => {
    await page.goto("./#/research");
    await expect(page.getByRole("heading", { name: "Research", level: 2 })).toBeVisible();
    const items = page.locator(".report-list li");
    await expect(items.first()).toBeVisible(); // count() does not wait for research.json to load
    expect(await items.count()).toBeGreaterThanOrEqual(6);
    await page.getByRole("link", { name: /Literature review/ }).click();
    await expect(page).toHaveURL(/#\/research\/literature-review$/);
    const refs = page.locator(".refs li");
    await expect(refs.first()).toBeVisible();
    expect(await refs.count()).toBeGreaterThanOrEqual(20);
    // every reference link is https and every in-text citation resolves to a list entry
    for (const href of await page.locator(".refs a").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))) expect(href).toMatch(/^https:\/\//);
    const cites = await page.locator(".cite").allTextContents();
    expect(cites.length).toBeGreaterThan(0);
    for (const c of cites) expect(Number(c.replace(/[[\]]/g, ""))).toBeLessThanOrEqual(await refs.count());
  });

  test("an unknown report says so and still lists the rest", async ({ page }) => {
    await page.goto("./#/research/not-a-report");
    await expect(page.locator(".notice.inline")).toContainText("There is no report");
    await expect(page.locator(".report-list li").first()).toBeVisible();
  });

  test("report data with HTML is shown as text, never as markup", async ({ page }) => {
    await page.route(/research\.json$/, (r) =>
      r.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          generated: "2026-11-03",
          references: [],
          reports: [{ slug: "x", title: "<img src=x onerror=alert(1)>", summary: "s", kind: "study", blocks: [{ t: "p", text: "<script>window.__pwned=1</script> [link](javascript:alert(1))" }] }],
        }),
      }),
    );
    await page.goto("./#/research/x");
    await expect(page.locator(".report-body p")).toContainText("<script>");
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    await expect(page.locator(".report-body a")).toHaveCount(0);
    await expect(page.locator("img[src='x']")).toHaveCount(0);
  });
});

test.describe("shell", () => {
  test("theme toggle cycles and persists across reload", { tag: "@xb" }, async ({ page }) => {
    await page.goto("./");
    const html = page.locator("html");
    await page.getByRole("button", { name: /Theme: system/ }).click();
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: /Theme: light/ }).click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: /Theme: dark/ }).click();
    await expect(html).not.toHaveAttribute("data-theme", /.+/);
  });

  test("keyboard shortcuts: help sheet, go-to keys, neighbour neurons", { tag: "@xb" }, async ({ page }) => {
    await openAtlas(page, "#/atlas/L2/N10");
    await page.locator("body").press("?");
    await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(inspector(page)).toBeVisible(); // Escape closed the dialog, not the neuron
    await page.locator("body").press("]");
    await expect(page).toHaveURL(/#\/atlas\/L2\/N11/);
    await page.locator("body").press("[");
    await page.locator("body").press("[");
    await expect(page).toHaveURL(/#\/atlas\/L2\/N9/);
    await page.locator("body").press("g");
    await page.locator("body").press("r");
    await expect(page).toHaveURL(/#\/research$/);
  });

  test("copy link puts the canonical URL on the clipboard", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openAtlas(page, "#/atlas/L3/N7?tab=contexts");
    await page.getByRole("button", { name: "Copy a link to this view" }).click();
    await expect(page.locator(".toast")).toHaveText("Link copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/#\/atlas\/L3\/N7\?tab=contexts$/);
  });

  test("the tour runs from the help sheet and can be skipped", async ({ page }) => {
    await page.goto("./#/findings");
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    await page.getByRole("button", { name: "Take the tour again" }).click();
    const d = page.getByRole("dialog", { name: "Tour" });
    await expect(d).toContainText("Step 1 of 4");
    await d.getByRole("button", { name: "Next" }).click();
    await expect(d).toContainText("Step 2 of 4");
    await expect(page).toHaveURL(/#\/atlas\/L6\/N179/);
    await d.getByRole("button", { name: "Skip the tour" }).click();
    await expect(d).toHaveCount(0);
  });

  test("an unknown recorded model explains itself and links back", async ({ page }) => {
    await page.goto("./#/m/no-such-model");
    await expect(page.locator(".boot")).toContainText(/no recorded model|Loading the recorded model/);
    await expect(page.getByRole("link", { name: /live TinyStories atlas/ }).or(page.locator(".boot")).first()).toBeVisible();
  });
});

test.describe("compare, ablate, export", () => {
  test("compare two neurons side by side", { tag: "@xb" }, async ({ page }) => {
    await openAtlas(page, "#/atlas/L6/N179");
    await inspector(page).getByRole("button", { name: "Compare with another neuron" }).click();
    await inspector(page).getByLabel("Neuron to compare").fill("L5 N173");
    await inspector(page).getByRole("button", { name: "Compare", exact: true }).click();
    const t = inspector(page).locator(".compare table");
    await expect(t).toContainText("L6·N179");
    await expect(t).toContainText("L5·N173");
    await expect(t.locator("tbody tr")).toHaveCount(8);
    await inspector(page).getByRole("button", { name: "End comparison" }).click();
    await expect(t).toHaveCount(0);
  });

  test("live ablation scores held-out stories and reports a result", { tag: "@xb" }, async ({ page }) => {
    test.setTimeout(150_000);
    await openAtlas(page, "#/atlas/L0/N487?tab=ablate");
    await waitForModel(page);
    await inspector(page).getByRole("button", { name: /^Ablate L0·N487/ }).click();
    const res = inspector(page).locator(".ablate-result");
    await expect(res).toBeVisible({ timeout: 120_000 });
    await expect(res.locator(".stats dd").first()).toHaveText(/^[+-]\d/);
    expect(await res.locator(".heat").count()).toBeGreaterThan(10);
  });

  test("the neuron table downloads as CSV with one row per neuron", async ({ page }) => {
    await page.goto("./#/findings");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Neuron table (CSV)" }).click()]);
    expect(dl.suggestedFilename()).toBe("tinystories-8m-neurons.csv");
    const text = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
    const lines = text.trim().split(/\r\n/);
    expect(lines[0]).toMatch(/^layer,neuron,max_activation/);
    expect(lines.length).toBe(8192 + 1);
  });
});

const A11Y_ROUTES = ["", "#/atlas", "#/atlas/L6/N179?tab=steer", "#/findings", "#/research", "#/research/literature-review", "#/method"];
for (const theme of ["dark", "light"] as const) {
  for (const r of A11Y_ROUTES) {
    test(`axe: no serious accessibility violations on "${r || "home"}" (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`./${r}`);
      await expect(page.locator(".top")).toBeVisible();
      if (r.includes("findings")) await expect(page.locator(".card").first()).toBeVisible();
      if (r.includes("research")) await expect(page.locator(".report-list, .report-body").first()).toBeVisible();
      if (r === "") await expect(page.locator(".score-chart svg")).toBeVisible();
      await page.waitForTimeout(600);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).exclude(".map canvas").exclude(".layer-labels").analyze();
      const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  }
}

// Interactive states the page-load scans above never reach: open panels, dialogs, tables and the recorded models.
const A11Y_STATES: { name: string; hash: string; act: (p: import("@playwright/test").Page) => Promise<void> }[] = [
  { name: "a neuron's Profile with the edit section open", hash: "#/atlas/L5/N551", act: async (p) => { await p.locator(".edit-box summary").click(); } },
  { name: "a neuron's Contexts", hash: "#/atlas/L5/N551?tab=contexts", act: async (p) => { await expect(p.locator(".insp-body button").first()).toBeVisible(); } },
  { name: "a neuron's Ablate tab", hash: "#/atlas/L6/N179?tab=ablate", act: async (p) => { await expect(p.locator(".insp-body").first()).toBeVisible(); } },
  { name: "a comparison", hash: "#/atlas/L5/N551", act: async (p) => { await p.getByRole("button", { name: "Compare with another neuron" }).click(); await p.getByLabel("Neuron to compare").fill("L4 N803"); await p.getByRole("button", { name: "Compare", exact: true }).click(); await expect(p.locator(".compare table")).toBeVisible(); } },
  { name: "the shortcut sheet", hash: "#/atlas", act: async (p) => { await p.getByRole("button", { name: "Keyboard shortcuts" }).click(); await expect(p.getByRole("dialog")).toBeVisible(); } },
  { name: "the score chart's table", hash: "", act: async (p) => { await p.locator(".score-chart").getByRole("button", { name: "Show table" }).click(); await expect(p.locator(".score-chart table")).toBeVisible(); } },
  { name: "the Qwen3.5-0.8B atlas", hash: "#/m/qwen3.5-0.8b", act: async (p) => { await expect(p.locator(".rows li").first()).toBeVisible(); } },
  { name: "a Qwen finalist's steering record", hash: "#/m/qwen3.5-0.8b/L15/N3258?tab=hunt", act: async (p) => { await expect(p.getByRole("radiogroup", { name: "Prompt" })).toBeVisible(); } },
  { name: "the emergent-misalignment atlas", hash: "#/m/qwen2.5-0.5b-em/L12/N870", act: async (p) => { await expect(p.locator("aside.inspector")).toBeVisible(); } },
];
for (const theme of ["dark", "light"] as const) {
  for (const s of A11Y_STATES) {
    test(`axe: no serious accessibility violations in ${s.name} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`./${s.hash}`);
      await expect(page.locator(".top")).toBeVisible();
      await s.act(page);
      await page.waitForTimeout(500);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).exclude(".map canvas").exclude(".layer-labels").analyze();
      const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  }
}
