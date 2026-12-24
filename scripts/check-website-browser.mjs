// Run against an isolated Next server. See scripts/fixtures/website-browser-server.mjs.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import assignments from "../content/website/case-solution-areas.json" with { type: "json" };

const base = new URL(process.argv[2] || "http://127.0.0.1:3210");
assert.ok(base.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname)
  && !base.username && !base.password && base.href === base.origin + "/", "Use a local HTTP origin only");

async function linuxLaunchOptions() {
  const { default: chromium } = await import("@sparticuz/chromium");
  return { args: chromium.args, executablePath: await chromium.executablePath() };
}

// Model the vendor's English DOM, including dynamically inserted controls.
// All translations and language changes must come from the app itself.
function cookieYesFixture() {
  document.addEventListener("show-test-banner", () => {
    const banner = document.createElement("aside");
    banner.className = "cky-consent-container";
    banner.innerHTML = `<div class="cky-consent-bar"><p class="cky-title">We value your privacy</p>
      <div class="cky-notice-btn-wrapper"><button>Customise</button><button>Reject All</button>
      <button>Accept All</button></div></div>`;
    banner.querySelector("button").onclick = () => {
      const modal = document.createElement("div");
      modal.className = "cky-modal";
      modal.innerHTML = `<label><input type="checkbox" aria-label="Enable Analytics">Analytics</label>
        <button>Save My Preferences</button>`;
      document.body.append(modal);
    };
    document.body.append(banner);
  }, { once: true });
  document.documentElement.dataset.testBannerReady = "true";
}

const chatTurns = 20;
const requests = { chat: [], lead: [], contact: [] };
const errors = [];
async function intercept(route) {
  const request = route.request();
  const url = new URL(request.url());
  const local = url.origin === base.origin;
  const form = url.hostname === "formspree.io" && url.pathname.startsWith("/f/");
  if (url.hostname === "cdn-cookieyes.com" && request.resourceType() === "script") {
    return route.fulfill({ contentType: "application/javascript", body: `(${cookieYesFixture})();` });
  }
  if (request.method() === "POST" && (form || local)) {
    const endpoint = form ? "contact" : { "/api/chat": "chat", "/api/lead": "lead" }[url.pathname];
    if (endpoint) {
      const turn = requests[endpoint].push(request.postDataJSON());
      if (endpoint === "chat") {
        if (turn === chatTurns + 1) return route.fulfill({ status: 429, json: {} });
        return route.fulfill({ json: { content: `Örnek yanıt ${turn}` } });
      }
      // Simulate a delivery failure before a successful retry.
      return route.fulfill({
        status: turn === 1 ? 503 : 200, json: { ok: turn > 1 },
        headers: { "Access-Control-Allow-Origin": base.origin },
      });
    }
  }
  // No live form, CRM, analytics, remote images or model requests.
  if (request.method() !== "GET" || url.pathname.startsWith("/api/")) {
    errors.push(`Unexpected request: ${request.method()} ${url.pathname}`);
    return route.abort();
  }
  if (!local || request.resourceType() === "image") return route.abort();
  return route.continue();
}

const launcher = ".public-chat-widget button[aria-expanded]";
const finance = "/services/financial-performance-intelligence";
const language = (page, lang) => page.locator(`header nav a[hreflang="${lang}"]:visible`);

async function checkChatPosition(page) {
  const button = page.locator(launcher);
  const { width, height } = page.viewportSize();
  const initial = await button.boundingBox();
  const right = width - initial.x - initial.width;
  const bottom = height - initial.y - initial.height;
  assert.ok(right >= 10 && right <= 24 && bottom >= 10 && bottom <= 24, "Chat must stay in the lower right");
  assert.ok(initial.width >= 44 && initial.height >= 44);
  for (const top of [height, 40, 0]) {
    await page.evaluate(y => {
      window.scrollTo({ top: y, behavior: "instant" });
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }, top);
    assert.deepEqual(await button.boundingBox(), initial, "Scrolling must not move the launcher");
  }
}

async function visit(page, path) {
  const res = await page.goto(path, { waitUntil: "load" });
  assert.equal(res.status(), 200, path);
  assert.equal(page.url(), base.origin + path);
  await page.locator(launcher).waitFor();
  assert.equal(await page.locator("main").count(), 1, path);
  assert.equal(await page.locator("main h1").count(), 1, path);
  assert.equal(await page.locator("html").getAttribute("lang"), path.startsWith("/tr") ? "tr" : "en", path);
  assert.doesNotMatch(await page.title(), /Ereteam\s*\|\s*Ereteam/i);
}

async function follow(page, link, path) {
  await link.waitFor();
  assert.equal(await link.getAttribute("href"), path, `Link on ${page.url()}`);
  await link.click();
  await page.waitForURL(base.origin + path);
  const lang = path.startsWith("/tr") ? "tr" : "en";
  await page.locator(`html[lang="${lang}"] main h1`).waitFor();
}

// Root scrollWidth misses text clipped by overflow:hidden inside an otherwise
// well-sized page. Measure rendered text lines except intentional scroll areas.
async function checkLayout(page) {
  const issues = await page.evaluate(() => {
    const problems = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) problems.push("page overflow");
    const main = document.querySelector("main");
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    const range = new Range();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement;
      if (!node.textContent.trim() || element.closest("script,style,svg,option,noscript,.sr-only")) continue;
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()];
      if (!rects.length) continue;
      const cell = element.closest(".product-sample-row > div");
      const { left, right } = cell?.getBoundingClientRect() || { left: 0, right: innerWidth };
      if (rects.every(rect => rect.left >= left - 1 && rect.right <= right + 1)) continue;
      let parent = element;
      while (parent !== main && !["auto", "scroll"].includes(getComputedStyle(parent).overflowX)) parent = parent.parentElement;
      if (parent === main || cell) problems.push(node.textContent.trim().slice(0, 60));
    }
    return problems.slice(0, 5);
  });
  assert.deepEqual(issues, [], `${page.url()} @ ${page.viewportSize().width}px: ${issues.join(", ")}`);
}

async function checkShortScreen(page) {
  await visit(page, "/tr");
  await page.getByRole("button", { name: "Menüyü aç" }).click();
  const menu = page.locator("#public-mobile-menu");
  await menu.waitFor();
  assert.equal(await page.locator('header [role="group"]:visible').count(), 1);
  await menu.locator('a[href="/tr/products/obserian"]').waitFor();
  await menu.locator('a[href="/tr/services/financial-performance-intelligence#budget-planning"]').waitFor();
  assert.equal(await page.locator(launcher).isVisible(), false, "Chat must not cover the menu");
  const contact = menu.locator('a[href="/tr/contact"]');
  await contact.scrollIntoViewIfNeeded();
  await follow(page, contact, "/tr/contact");
  await menu.waitFor({ state: "hidden" });
  await page.locator(launcher).click();
  const input = page.getByRole("textbox", { name: "Sorunuzu yazın..." });
  await input.waitFor();
  assert.ok(await input.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
  }), "Chat input must remain visible on short screens");
  await input.press("Escape");
  await input.waitFor({ state: "hidden" });
}

async function checkPages(page) {
  for (const path of ["/", "/tr", "/tr/contact", "/tr/insights", "/tr/social-media", "/tr/products", "/tr/rehberler"]) {
    await visit(page, path);
    await checkLayout(page);
    if (path === "/" || path === "/tr") {
      const prefix = path === "/" ? "" : "/tr";
      const hero = page.locator("main [data-home-banners]");
      const choices = hero.locator("button[aria-current]");
      const planning = hero.locator('[data-focus="planning"]');
      const product = hero.locator('[data-focus="obserian"]');
      const budget = hero.locator('[data-highlight="planning"] [data-case]');
      const example = hero.locator('[data-highlight="obserian"] a');
      assert.equal(await choices.count(), 2);
      await planning.locator(`a[href="${prefix}${finance}"]`).waitFor();
      await budget.waitFor();
      assert.equal(await product.isVisible(), false);
      assert.equal(await example.isVisible(), false);
      const first = await hero.boundingBox();
      assert.equal((await planning.boundingBox()).width, page.viewportSize().width);
      await choices.last().click();
      await product.locator(`a[href="${prefix}/products/obserian"]`).waitFor();
      await product.locator(`a[href="${prefix}/contact?product=obserian"]`).waitFor();
      await example.waitFor();
      assert.equal(await example.getAttribute("href"), prefix + "/products/obserian#example-data-flow");
      assert.equal(await budget.isVisible(), false);
      assert.equal(await planning.isVisible(), false);
      assert.equal((await product.boundingBox()).width, first.width);
      assert.equal((await hero.boundingBox()).height, first.height);
      await product.locator("h1").waitFor({ state: "visible" });
      assert.equal(await hero.locator("h1:visible").count(), 1);
      await checkLayout(page);
      await choices.last().press("ArrowLeft");
      await budget.waitFor();
      await planning.locator("h1").waitFor({ state: "visible" });
      assert.equal(await example.isVisible(), false);
      for (const route of [finance + "#budget-planning", "/services/data-cloud-ai"]) {
        await page.locator(`main a[href="${prefix}${route}"]`).first().waitFor();
      }
      await checkChatPosition(page);
      const labels = path === "/" ? ["Financial Performance & Intelligence", "Data, Cloud & AI", "Marketing Intelligence"]
        : ["Finansal Performans", "Veri, Bulut ve Yapay Zekâ", "Pazarlama Analitiği"];
      for (const [index, target] of [finance, "/services/data-cloud-ai", "/services/marketing-intelligence"].entries()) {
        const link = page.locator(`main article a[href="${path === "/" ? "" : "/tr"}${target}"]:has(img)`);
        assert.equal(await link.getAttribute("aria-label"), labels[index]);
      }
    }
  }
  for (const prefix of ["", "/tr"]) {
    const guide = prefix ? "/tr/insights/veri-kalitesi-araclari" : "/insights/data-quality-tools";
    const guideLabel = prefix ? "Veri Kalitesi Rehberi" : "Data Quality Guide";
    await visit(page, prefix + "/insights");
    assert.equal(await page.locator(`footer a[href="${guide}"]`).innerText(), guideLabel);
    const mobile = page.viewportSize().width < 1280;
    const group = mobile ? "mobile-group-discover" : "desktop-group-discover";
    if (mobile) {
      await page.locator('button[aria-controls="public-mobile-menu"]').click();
      await page.locator(`button[aria-controls="${group}"]`).click();
    } else {
      await page.locator(`a[aria-controls="${group}"]`).hover();
    }
    const guideLink = page.locator(`#${group}`).getByRole("link", { name: guideLabel, exact: true });
    await follow(page, guideLink, guide);
    await guideLink.waitFor({ state: "hidden" });
    await checkLayout(page);
    assert.equal(await page.locator("main tbody tr").count(), 6);
    assert.equal(await page.locator("main a[download]").count(), 2);
    await page.locator(`main a[href="${prefix}/products/obserian"]`).first().waitFor();
    for (const product of ["obserian", "pharmeta", "maturytics"]) {
      await visit(page, `${prefix}/products/${product}`);
      if (product === "obserian") {
        await page.locator("#example-data-flow").waitFor();
        await page.locator(`main nav a[href="${guide}"]`).waitFor();
      }
      await page.locator(".product-sample-row > div:nth-child(3)").first().waitFor();
      await checkLayout(page);
      await page.locator(`main a[href="${prefix}/contact?product=${product}"]`).first().waitFor();
    }
  }
}

async function checkCookies(page) {
  const showBanner = async () => {
    await page.locator('html[data-test-banner-ready="true"]').waitFor({ state: "attached" });
    await page.evaluate(() => document.dispatchEvent(new Event("show-test-banner")));
  };
  await visit(page, "/contact");
  await showBanner();
  assert.equal(await page.locator(".cky-title").textContent(), "We value your privacy");
  assert.equal(await page.locator(launcher).isVisible(), false);
  await page.locator(".cky-consent-container").evaluate(banner => banner.classList.add("cky-hide"));
  await page.locator(launcher).waitFor();
  await visit(page, "/tr/contact");
  // A server-rendered link can navigate before the client router takes over.
  // Verify the mobile header is interactive before testing in-place translation.
  const menu = page.locator('button[aria-controls="public-mobile-menu"]');
  await menu.click();
  await page.locator("#public-mobile-menu").waitFor();
  await menu.click();
  await page.locator("#public-mobile-menu").waitFor({ state: "hidden" });
  await showBanner();
  const title = page.locator(".cky-title");
  const buttons = page.locator(".cky-consent-container button");
  await title.filter({ hasText: "Gizliliğinize önem veriyoruz" }).waitFor();
  assert.deepEqual(await buttons.allTextContents(), ["Özelleştir", "Tümünü reddet", "Tümünü kabul et"]);
  await buttons.first().click();
  const toggle = page.locator(".cky-modal input");
  await page.locator('.cky-modal input[aria-label="Analiz çerezlerini aç"]').waitFor();
  assert.equal(await page.locator(".cky-modal button").textContent(), "Tercihlerimi kaydet");
  await follow(page, language(page, "en"), "/contact");
  assert.equal(await title.textContent(), "We value your privacy");
  assert.deepEqual(await buttons.allTextContents(), ["Customise", "Reject All", "Accept All"]);
  assert.equal(await toggle.getAttribute("aria-label"), "Enable Analytics");
  await follow(page, language(page, "tr"), "/tr/contact");
  assert.equal(await toggle.getAttribute("aria-label"), "Analiz çerezlerini aç");
  assert.equal(await toggle.isChecked(), false);
}

async function checkNavigation(page) {
  await visit(page, "/tr/use-cases");
  const solution = page.locator("#case-solution-area");
  await solution.selectOption("finance");
  const rows = page.locator('main h3 a[href*="/use-cases/"]');
  const filtered = Object.keys(assignments).filter(slug => assignments[slug] === "finance")
    .map(slug => "/use-cases/" + slug).sort();
  assert.ok(filtered.length > 0);
  await page.waitForFunction(count => document.querySelectorAll('main h3 a[href*="/use-cases/"]').length === count, filtered.length);
  const visibleCases = () => rows.evaluateAll(links => links.map(link => link.pathname.replace(/^\/tr\//, "/")).sort());
  assert.deepEqual(await visibleCases(), filtered);
  await follow(page, language(page, "en"), "/use-cases?solution=finance");
  assert.deepEqual(await visibleCases(), filtered);
  await follow(page, language(page, "tr"), "/tr/use-cases?solution=finance");
  assert.equal(await solution.inputValue(), "finance");
  assert.deepEqual(await visibleCases(), filtered);

  await visit(page, "/tr" + finance + "#budget-planning");
  await checkLayout(page);
  await follow(page, language(page, "en"), finance + "#budget-planning");
  await checkLayout(page);
  await page.locator('main nav a[href="#ibm-planning-analytics"]').click();
  await page.locator(`header nav a[href="/tr${finance}#ibm-planning-analytics"]:visible`).waitFor();
  await follow(page, language(page, "tr"), "/tr" + finance + "#ibm-planning-analytics");
  await page.waitForFunction(() => {
    const top = document.getElementById("ibm-planning-analytics").getBoundingClientRect().top;
    return top >= document.querySelector(".site-header").offsetHeight && top < innerHeight;
  });

  await visit(page, "/insights/guides/moving-from-excel-to-budget-planning");
  await follow(page, language(page, "tr"), "/tr/rehberler/excelden-butce-planlamaya-gecis");
  await checkLayout(page);
  await visit(page, "/tr/insights/articles");
  const filters = page.locator("main nav").first();
  assert.equal(await filters.locator("a").count(), 3);
  assert.equal(await page.locator('main nav a[href*="feed.xml"],main nav a[href$="rehberler"]').count(), 0);
  await follow(page, page.locator('main nav a[href$="?lang=en"]'), "/tr/insights/articles?lang=en");
  await checkLayout(page);
  const article = page.locator('main a[href^="/insights/articles/"]').first();
  const original = await article.getAttribute("href");
  await follow(page, article, original);
  await page.locator('header [lang="tr"]:visible').filter({ hasText: "İngilizce makale" }).first().waitFor();
  await follow(page, language(page, "tr"), "/tr/insights/articles");
}

async function checkContact(page) {
  for (const [slug, code, interest] of [["financial-performance-intelligence", "finance", "Financial Performance & Intelligence"], ["data-cloud-ai", "data", "Data, Cloud & AI"], ["marketing-intelligence", "marketing", "Marketing Intelligence"]]) {
    await visit(page, "/tr/services/" + slug);
    const path = "/tr/contact?service=" + code;
    await follow(page, page.locator('main a[href="' + path + '"]').first(), path);
    assert.equal(await page.locator("#areaOfInterest").inputValue(), interest);
  }
  await visit(page, "/tr/products/obserian");
  await follow(page, page.locator('main a[href="/tr/contact?product=obserian"]').first(), "/tr/contact?product=obserian");
  assert.match(await page.locator("#areaOfInterest").inputValue(), /Obserian/);
  await follow(page, language(page, "en"), "/contact?product=obserian");
  assert.match(await page.locator("#areaOfInterest").inputValue(), /Obserian/);
  await follow(page, language(page, "tr"), "/tr/contact?product=obserian");

  const submit = page.locator('main form button[type="submit"]');
  const submitBox = await submit.boundingBox();
  assert.ok(submitBox.x + submitBox.width <= (await page.locator(launcher).boundingBox()).x,
    "The fixed chat button must leave room for contact submission");
  await page.locator("#fullName").fill("   ");
  await page.locator("#company").fill(" ");
  await page.locator("#email").fill("example@example.invalid");
  await page.locator("#country").selectOption("Türkiye");
  await page.locator("#message").fill(" ".repeat(24));
  await submit.click();
  await page.locator("#fullName:focus").waitFor();
  assert.match(await page.locator("#fullName-error").textContent(), /karakter/);
  assert.equal(requests.contact.length, 0);

  await page.locator("#fullName").fill("  Sample Person  ");
  await page.locator("#company").fill("  Sample Company  ");
  await page.locator("#message").fill("  Örnek bütçe planlama sorusu  ");
  await submit.click();
  await page.locator('main form > [role="alert"]').waitFor();
  await submit.click();
  const receipt = page.locator('main [role="status"] h2:focus');
  await receipt.waitFor();
  assert.match(await receipt.innerText(), /Mesajınız alındı/);
  assert.ok(await receipt.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.top >= document.querySelector(".site-header").offsetHeight && rect.bottom <= innerHeight;
  }), "Contact submission confirmation must fit below the header");
  assert.equal(requests.contact.length, 2);
  assert.ok(requests.contact[0].submission_id);
  assert.deepEqual(requests.contact[0], requests.contact[1]);
  assert.equal(requests.contact[1].name, "Sample Person");
  assert.equal(requests.contact[1].message, "Örnek bütçe planlama sorusu");
}

async function checkAssistant(page) {
  await visit(page, "/tr/contact");
  const widget = page.locator(".public-chat-widget");
  const open = page.locator(launcher);
  const input = widget.locator('input[aria-describedby="chat-length"]');
  const anchor = await open.boundingBox();
  await open.click();
  await input.fill("a".repeat(2001));
  assert.deepEqual(await open.boundingBox(), anchor, "Opening chat must not move its close button");
  assert.equal(await input.getAttribute("aria-invalid"), "true");
  assert.ok(await widget.getByRole("button", { name: "Mesaj gönder" }).isDisabled());
  await input.press("Enter");
  await input.fill("Taslak");
  await input.press("Escape");
  await page.locator(launcher + ":focus").waitFor();
  assert.deepEqual(await open.boundingBox(), anchor, "Closing chat must restore the same button position");
  await open.click();
  assert.equal(await input.inputValue(), "Taslak");

  const history = [];
  for (let turn = 1; turn <= chatTurns; turn++) {
    const question = turn === 11
      ? "Gözlemlenebilirlik".repeat(120).slice(0, 2000)
      : `Örnek planlama sorusu ${turn}`;
    const response = `Örnek yanıt ${turn}`;
    await input.fill(question);
    await input.press("Enter");
    await widget.getByText(response, { exact: true }).waitFor();
    history.push({ role: "user", content: question });
    assert.equal(requests.chat.length, turn);
    const payload = requests.chat.at(-1);
    assert.equal(payload.currentPage, "/tr/contact");
    assert.ok(payload.sessionId);
    assert.equal(payload.sessionId, requests.chat[0].sessionId);
    assert.deepEqual(payload.messages, history.slice(-20), `Conversation history at turn ${turn}`);
    history.push({ role: "assistant", content: response });

    if (turn === 11) {
      assert.ok(await widget.getByText(question, { exact: true }).evaluate(el => {
        const bounds = el.closest(".public-chat-widget").getBoundingClientRect();
        return [...el.getClientRects()].every(rect => rect.left >= bounds.left && rect.right <= bounds.right);
      }), "Long Turkish messages must wrap within the chat");
    }
    if (turn === 1) {
      await widget.getByRole("button", { name: /uzmanla görüşün/i }).click();
      await widget.locator('input[name="name"]').fill("Example Contact");
      await widget.locator('input[name="email"]').fill("lead@example.invalid");
      const send = widget.locator('button[type="submit"]');
      await send.click();
      await widget.locator('form [role="alert"]').waitFor();
      await send.click();
      await widget.locator('[role="status"]').waitFor();
      assert.equal(requests.lead.length, 2);
      assert.ok(requests.lead[0].submissionId);
      assert.deepEqual(requests.lead[0], requests.lead[1]);
    }
  }
  await input.fill("Tekrar deneme sorusu");
  await input.press("Enter");
  await widget.getByRole("button", { name: "Tekrar dene" }).click();
  await widget.getByText(`Örnek yanıt ${chatTurns + 2}`, { exact: true }).waitFor();
  assert.deepEqual(requests.chat.at(-1), requests.chat.at(-2), "Retry must not duplicate the question");
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /Example Contact|lead@example\.invalid/);
  await widget.getByTitle("Sohbeti temizle").click();
  await widget.getByTitle("Sohbeti temizle").waitFor({ state: "hidden" });
  await page.waitForFunction(() => !localStorage.getItem("ereteam-iq-v1"));
}

// Exercise a native form POST before React hydrates. Intercept the request
// before it hits the login counter. Next rejects a missing or null origin.
async function checkLoginOrigin(context) {
  const page = await context.newPage();
  try {
    page.setDefaultTimeout(10000);
    await page.route("**/*", route => {
      const request = route.request();
      if (new URL(request.url()).origin !== base.origin || request.resourceType() === "script") return route.abort();
      if (request.method() === "POST") return route.fulfill({ status: 200, body: "ok" });
      return route.continue();
    });
    for (const path of ["/presales/login", "/spark/login"]) {
      await page.goto(path);
      if (path === "/presales/login") await page.locator('input[name="username"]').fill("fixture");
      await page.locator('input[name="password"]').fill("fixture");
      const submitted = page.waitForRequest(request => request.method() === "POST");
      await page.locator('input[name="password"]').press('Enter');
      const request = await submitted;
      assert.equal(new URL(request.url()).pathname, path);
      assert.equal(await request.headerValue("origin"), base.origin, path);
    }
    console.log("[website] Both native login forms preserve Origin.");
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  ...(process.env.VERCEL_BROWSER_TEST === "1" && process.platform === "linux" ? await linuxLaunchOptions() : {}),
});

try {
  const context = await browser.newContext({
    baseURL: base.origin, locale: "tr-TR", timezoneId: "Europe/Istanbul",
    reducedMotion: "reduce", serviceWorkers: "block",
  });
  await context.route("**/*", intercept);
  await checkLoginOrigin(context);
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  page.on("pageerror", error => errors.push(error.message));
  for (const [width, height, tests] of [
    [1440, 900, [checkPages, checkNavigation]],
    [320, 568, [checkPages, checkCookies, checkNavigation]],
    [568, 320, [checkShortScreen]],
    [390, 600, [checkContact, checkAssistant]],
  ]) {
    await page.setViewportSize({ width, height });
    for (const test of tests) {
      console.log(`[website] ${width}×${height} ${test.name}`);
      try {
        await test(page);
        assert.deepEqual(errors, []);
      } catch (error) {
        console.error(`[website] ${page.url()} ${errors.join(" ")}`);
        throw error;
      }
    }
  }
  console.log("[website] Browser checks passed with simulated submissions and chat.");
} finally {
  await browser.close();
}
