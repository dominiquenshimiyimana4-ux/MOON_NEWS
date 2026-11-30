// Reproduces the reported login problems across the four roles.
const BASE = process.env.QA_BASE ?? "http://localhost:3200";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for QA role tests.`);
  return value;
}

const ACCOUNTS = {
  admin: { email: required("QA_ADMIN_EMAIL"), password: required("QA_ADMIN_PASSWORD") },
  author: { email: required("QA_AUTHOR_EMAIL"), password: required("QA_AUTHOR_PASSWORD") },
  advertiser: { email: required("QA_ADVERTISER_EMAIL"), password: required("QA_ADVERTISER_PASSWORD") },
  reader: { email: required("QA_READER_EMAIL"), password: required("QA_READER_PASSWORD") },
};

export default async function run(page) {
  page.setDefaultTimeout(120000);
  const out = {};
  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => consoleErrors.push("pageerror: " + String(e).slice(0, 400)));

  for (const [role, creds] of Object.entries(ACCOUNTS)) {
    if (process.env.QA_ONLY && !process.env.QA_ONLY.split(",").includes(role)) continue;
    const before = consoleErrors.length;
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForSelector("#email", { timeout: 120000 });
    await page
      .waitForFunction(
        () => {
          const b = document.querySelector('form button[type="submit"]');
          if (!b) return false;
          const key = Object.keys(b).find((k) => k.startsWith("__reactProps"));
          return !!(key && b[key] && typeof b[key].onClick !== "undefined");
        },
        { timeout: 60000 }
      )
      .catch(() => {});
    await page.fill("#email", creds.email);
    await page.fill("#password", creds.password);
    await page.locator('form button[type="submit"]').first().click();
    await page.waitForTimeout(8000);
    const body = await page.locator("body").innerText().catch(() => "");
    out[role] = {
      url: new URL(page.url()).pathname,
      card: (await page.locator(".card").first().innerText().catch(() => "")).slice(0, 200),
      hasUser: await page.evaluate(() => localStorage.getItem("moon_news_user")),
      denied: /access required|administrator only/i.test(body),
      newErrors: consoleErrors.slice(before),
    };
    await page.evaluate(() => localStorage.clear());
  }

  if (process.env.QA_ADMIN_VISIT) {
    consoleErrors.length = 0;
    await page.goto(`${BASE}/admin`, { waitUntil: "domcontentloaded", timeout: 300000 });
    await page.waitForTimeout(8000);
    out.adminWithoutLogin = {
      url: new URL(page.url()).pathname,
      errors: [...consoleErrors],
    };
  }
  return out;
}
