const READER_EMAIL = process.env.QA_READER_EMAIL;
const READER_PASSWORD = process.env.QA_READER_PASSWORD;

function requireCredential(value, name) {
  if (!value) throw new Error(`${name} is required for this QA script.`);
  return value;
}

export default async function run(page, ui) {
  const readerEmail = requireCredential(READER_EMAIL, "QA_READER_EMAIL");
  const readerPassword = requireCredential(READER_PASSWORD, "QA_READER_PASSWORD");
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.waitForSelector("#email", { timeout: 60000 });
  await page.fill("#email", readerEmail);
  await page.fill("#password", readerPassword);
  await page.locator('form button[type="submit"].w-full').click();
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(500);
    const s = await page.evaluate(() => !!localStorage.getItem("moon_news_user"));
    if (s) break;
  }
  return {
    url: page.url(),
    pageErrors: errs.slice(0, 5),
    stored: await page.evaluate(() => localStorage.getItem("moon_news_user")),
    vaultLen: await page.evaluate(
      () => JSON.parse(localStorage.getItem("moon_news_credentials") || "[]").length
    ),
    keys: await page.evaluate(() => Object.keys(localStorage)),
    allText: await page.evaluate(() => {
      const card = document.querySelector(".card");
      return card ? card.innerText : document.body.innerText.slice(-800);
    }),
  };
}
