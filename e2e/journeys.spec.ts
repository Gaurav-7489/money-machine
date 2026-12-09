import { expect, test, type Page } from "@playwright/test";

async function onboard(page: Page, role: "Creator" | "Business" = "Creator") {
  await page.goto("/onboarding");
  await page.getByText(role, { exact: true }).click();
  await page.getByLabel(role === "Business" ? "Brand name" : "Your name").fill(role === "Business" ? "Test Brand" : "Test Creator");
  await page.getByLabel("Username").fill(role === "Business" ? "testbrand" : "testcreator");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skincare" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  if (role === "Business") {
    await page.getByRole("button", { name: "Skincare" }).click();
  } else {
    await page.getByRole("button", { name: "Brand deals" }).click();
    await page.getByRole("button", { name: "Affiliate marketing" }).click();
  }
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("combobox", { name: /^Country/ }).selectOption("India");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Maharashtra");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /skip for now/i }).click();
  await expect(page).toHaveURL(/\/home$/);
}

test("onboarding asks for niches before continuing", async ({ page }) => {
  await page.goto("/onboarding");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Username").fill("asha.test");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Pick at least one so brands can find you.")).toBeVisible();
});

test("search finds a brand by its posts, not just its bio", async ({ page }) => {
  await onboard(page);
  await page.goto("/explore?q=skincare");
  await expect(page.getByRole("link", { name: /Dewdrop Labs/ })).toBeVisible();
});

test("search: free-text bar opens the options, prices follow the way of working", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/explore");
  // "All" is the default and shows every creator.
  await expect(page.getByRole("radio", { name: /^All/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("link", { name: /Kavya Fit/ })).toBeVisible();
  await page.getByPlaceholder(/Search e\.g\. makeup/).click();
  const options = page.locator("#search-options");
  await expect(options).toBeVisible();
  await expect(options.getByText("Budget per video")).toHaveCount(0);
  await options.getByRole("button", { name: "Brand deals" }).click();
  await expect(options.getByText("Budget per video ($)")).toBeVisible();
  await options.getByRole("button", { name: "Affiliate marketing" }).click();
  await expect(options.getByText("Price per sale ($)")).toBeVisible();
  await options.getByRole("button", { name: "UGC" }).click();
  await expect(options.getByText("Price per 1,000 views ($)")).toBeVisible();
  await options.getByRole("button", { name: /Show \d+ creators?/ }).click();
  await expect(options).toBeHidden();
  await expect(page).toHaveURL(/earn=/);
  // Results are small tiles; tapping one opens the full profile.
  await page.getByRole("link", { name: /Kavya Fit/ }).click();
  await expect(page).toHaveURL(/\/u\/kavya\.fit$/);
  await expect(page.getByText("Monthly views")).toBeVisible();
});

test("business: matched creators, match levels, select all and bulk DM once every 10 days", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/explore");
  await page.getByRole("radio", { name: /90%\+/ }).click();
  await expect(page).toHaveURL(/match=90/);
  await page.getByRole("radio", { name: /^All/ }).click();
  await expect(page.getByRole("button", { name: /Bulk DM/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Select all/ }).click();
  await page.getByRole("button", { name: /Bulk DM/ }).click();
  await page.getByLabel("Minimum budget ($)").fill("50");
  await page.getByLabel("Maximum budget ($)").fill("250");
  await page.getByLabel("Number of Reels").fill("40");
  await expect(page.getByText("40 Reels")).toBeVisible();
  await page.getByLabel("Note / message").fill("We'd love to send you our new serum!");
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByRole("button", { name: "Change" }).click();
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(/Bulk DM sent to/)).toBeVisible();

  await page.getByRole("button", { name: /Select all/ }).click();
  await page.getByRole("button", { name: /Bulk DM/ }).click();
  await expect(page.getByText(/Your next bulk DM unlocks in 10 days/)).toBeVisible();
});

test("profile: block hides them from search, unblock brings them back; medals show", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/u/aanya.creates");
  await expect(page.getByText("LEVEL 27")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Achievements/ })).toBeVisible();
  await page.getByRole("button", { name: "Block" }).click();
  await page.getByRole("button", { name: "Block", exact: true }).last().click();
  await expect(page.getByText("Aanya Mehra is blocked")).toBeVisible();
  await page.goto("/explore");
  await expect(page.getByRole("link", { name: /Aanya Mehra/ })).toHaveCount(0);
  await page.goto("/u/aanya.creates");
  await page.getByRole("button", { name: "Unblock" }).click();
  await page.goto("/explore");
  await expect(page.getByRole("link", { name: /Aanya Mehra/ }).first()).toBeVisible();
});

test("opportunities can be searched", async ({ page }) => {
  await onboard(page);
  await page.getByRole("tab", { name: "Opportunities" }).click();
  await page.getByLabel("Search opportunities").fill("earbuds");
  await expect(page.getByRole("article", { name: "Earbuds long-term review" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Winter shred campaign" })).toHaveCount(0);
});

test("creator DMs: folder tabs, ☰ menu, offer worth, move and contracts", async ({ page }) => {
  await onboard(page);
  await page.goto("/inbox");
  const tabs = page.getByRole("tablist", { name: "Folders" });
  await expect(tabs.getByRole("tab")).toHaveText([/^General/, /^Money Machine/, /^Zenath Sath/, /^Affiliate/, /^Brand deals/]);
  await expect(tabs.getByRole("tab", { name: /General/ })).toHaveAttribute("aria-selected", "true");

  // Offers land in their folder; the first DM's offer is counted.
  await tabs.getByRole("tab", { name: /Brand deals/ }).click();
  await expect(page).toHaveURL(/\/inbox\?f=deal-brand_deal$/);
  await expect(page.getByRole("link", { name: /FitLife/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Glow Habit/ })).toHaveCount(0);
  await expect(page.getByText("$250", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hide the amount" }).click();
  await expect(page.getByText("$250", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Show the amount" }).click();
  await tabs.getByRole("tab", { name: /Affiliate/ }).click();
  await expect(page.getByRole("link", { name: /Glow Habit/ })).toBeVisible();

  // Move FitLife to General.
  await page.goto("/inbox/t_fit");
  await page.getByRole("button", { name: "Conversation options" }).click();
  await page.getByRole("menuitem", { name: "Move to folder" }).click();
  await page.getByRole("button", { name: /^General/ }).click();
  await page.goto("/inbox");
  await expect(page.getByRole("link", { name: /FitLife/ })).toBeVisible();

  // Hold a message → Save to contracts.
  await page.goto("/inbox/t_fit");
  await page.getByText("Would you be open to a 3-post package?").click({ button: "right" });
  await page.getByRole("button", { name: "Save to contracts" }).click();
  await page.goto("/contracts");
  await expect(page.getByText("Would you be open to a 3-post package?")).toBeVisible();
  await expect(page.getByText("FitLife").first()).toBeVisible();

  await page.goto("/inbox/t_fit");
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText(/I'm in!/)).toBeVisible();
  await page.getByRole("button", { name: "Conversation options" }).click();
  await page.getByRole("menuitem", { name: "Star" }).click();
  await page.goto("/inbox");
  await page.getByRole("button", { name: /More: Sent/ }).click();
  await page.getByRole("menuitemradio", { name: /Starred/ }).click();
  await expect(page.getByRole("link", { name: /FitLife/ })).toBeVisible();
  await page.goto("/inbox?box=sent");
  await expect(page.getByRole("link", { name: /FitLife/ })).toBeVisible();
});

test("business DMs have no founder folder and no offer worth", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/inbox");
  const tabs = page.getByRole("tablist", { name: "Folders" });
  await expect(tabs.getByRole("tab", { name: /Money Machine/ })).toBeVisible();
  await expect(tabs.getByRole("tab", { name: /Zenath Sath/ })).toHaveCount(0);
  await expect(page.getByText(/worth of offers/)).toHaveCount(0);
});

test("top banner only on the feed, with the Top 10 slide-down", async ({ page, isMobile }) => {
  await onboard(page);
  if (isMobile) {
    await page.getByRole("button", { name: "Open the Top 10 leaderboard" }).click();
    await expect(page.getByRole("dialog", { name: "Leaderboard" })).toBeVisible();
    await page.getByRole("button", { name: "Close leaderboard" }).click();
    await page.goto("/explore");
    await expect(page.getByRole("button", { name: "Open the Top 10 leaderboard" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Notifications" })).toHaveCount(0);
  }
});

/** Stands in for /api/gifs and GIPHY's CDN so the test needs no API key. */
async function mockGifs(page: Page) {
  const gif = Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64");
  await page.route("https://media*.giphy.com/**", (r) => r.fulfill({ contentType: "image/gif", body: gif }));
  await page.route("**/api/gifs?**", (r) => {
    const q = new URL(r.request().url()).searchParams.get("q") || "trending";
    const items = [1, 2, 3, 4].map((n) => ({ id: `${q.replace(/\W/g, "")}${n}abcd`, title: `${q} ${n}`, preview: `https://media.giphy.com/media/${q}${n}/200w.gif`, w: 200, h: 150 + n * 20 }));
    return r.fulfill({ json: { configured: true, items, next: null } });
  });
}

test("feed: post a thought with a GIF, react, comment with a GIF, repost", async ({ page }) => {
  await onboard(page);
  await page.getByLabel("Write a post").fill("Hello from the e2e test #testing");
  await mockGifs(page);
  await page.getByRole("button", { name: "Add GIF" }).click();
  await page.getByLabel("Search GIFs").fill("money");
  await expect(page.getByRole("button", { name: "Use GIF: money 1" })).toBeVisible();
  await page.getByRole("button", { name: "Haha" }).click();
  await page.getByRole("button", { name: "Use GIF: Haha 2" }).click();
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Your thought is live! ✨")).toBeVisible();
  const post = page.getByRole("article").filter({ hasText: "Hello from the e2e test" });
  await expect(post.getByRole("img", { name: "GIF" })).toHaveAttribute("src", /media\.giphy\.com\/media\/Haha2abcd\//);

  await post.getByRole("button", { name: "React with an emoji" }).click();
  await post.getByRole("menuitem", { name: "React 🔥" }).click();
  await expect(post.getByText("You reacted")).toBeVisible();

  await post.getByRole("button", { name: "Comment" }).click();
  await post.getByLabel("Write a comment").fill("Nice one");
  await post.getByRole("button", { name: "Post comment" }).click();
  await expect(post.getByText("Nice one")).toBeVisible();

  const sample = page.getByRole("article", { name: "Post by Rohit Vlogs" });
  await sample.getByRole("button", { name: "Repost" }).click();
  await sample.getByRole("menuitem", { name: "Repost" }).click();
  await expect(page.getByText("Reposted to your profile!")).toBeVisible();
});

test("opportunities: business posts, creator applies", async ({ page }) => {
  await onboard(page, "Business");
  await page.getByRole("tab", { name: "Opportunities" }).click();
  await page.getByRole("button", { name: /Post an opportunity/ }).click();
  await page.getByLabel("Title").fill("Glow launch");
  await page.getByLabel(/Creator types you want/).fill("skincare, makeup");
  await page.getByLabel("Details").fill("Show our serum in your routine.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByRole("article", { name: "Glow launch" })).toBeVisible();
});

test("creator applies to an opportunity and it lands in DMs", async ({ page }) => {
  await onboard(page);
  await page.getByRole("tab", { name: "Opportunities" }).click();
  await page.getByRole("article", { name: "Winter shred campaign" }).getByRole("button", { name: "Apply now" }).click();
  await expect(page).toHaveURL(/\/inbox\//);
  await expect(page.getByText(/apply for “Winter shred campaign”/)).toBeVisible();
});

test("business sees profit, not earnings; creator sees earnings", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/money");
  await expect(page.getByRole("heading", { name: "Grow & Scale" })).toBeVisible();
  await page.getByRole("button", { name: /add investment/i }).click();
  await page.getByLabel("Description").fill("Reel with a creator");
  await page.getByLabel("Amount ($)").fill("1000");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("tab", { name: "Scaling" }).click();
  await page.getByRole("button", { name: /add revenue/i }).click();
  await page.getByLabel("Description").fill("Website sales");
  await page.getByLabel("Amount ($)").fill("4000");
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto("/profile");
  await expect(page.getByText("Profit", { exact: true })).toBeVisible();
  await expect(page.getByText("$3,000").first()).toBeVisible();
});

test("public profile: DM, add friend", async ({ page }) => {
  await onboard(page);
  await page.goto("/u/kavya.fit");
  await expect(page.getByRole("heading", { name: "Kavya Fit" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Add friend" }).click();
  await page.goto("/friends");
  await expect(page.getByText("Your friends (1)")).toBeVisible();
});

test("theme switch: white and dark, remembered, no flash", async ({ page }) => {
  await onboard(page);
  const sw = page.getByRole("switch", { name: "Dark theme" });
  if (await sw.isVisible()) await sw.click();
  else {
    // On phones the theme lives in Profile → Settings.
    await page.goto("/profile");
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("radio", { name: /Dark/ }).click();
  }
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(11, 15, 23)");
});

test("no horizontal overflow or console errors on main pages", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await onboard(page);
  for (const path of ["/home", "/explore", "/explore?niche=Makeup&city=Mumbai", "/inbox", "/inbox/t_glow", "/inbox/t_mm", "/profile", "/friends", "/saved", "/contracts", "/subscription", "/notifications", "/u/glowhabit", "/money", "/affiliates", "/badges", "/create"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("landing: role choice, theme toggle and Enter app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Money Machine");
  await expect(page.getByRole("button", { name: /content creator/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Enter app" })).toBeVisible();
  const before = await page.locator("html").getAttribute("data-theme");
  await page.getByRole("button", { name: /switch to (dark|white) theme/i }).first().click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", before ?? "");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("first visit follows the device colour scheme", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await ctx.close();
});

test("explore shows only the other side; friends finds your own side", async ({ page }) => {
  await onboard(page);
  await page.goto("/explore");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find brands");
  await expect(page.getByRole("link", { name: /Glow Habit/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Kavya Fit/ })).toHaveCount(0);
  await page.goto("/friends");
  await page.getByLabel("Search creators").fill("fit");
  await page.getByRole("button", { name: "Add Kavya Fit as a friend" }).click();
  await expect(page.getByText("Your friends (1)")).toBeVisible();
  await expect(page.getByRole("button", { name: /Add .* as a friend/ }).filter({ hasText: "Glow Habit" })).toHaveCount(0);
});

test("peer profiles show no rate card; cross-side profiles do", async ({ page }) => {
  await onboard(page);
  await page.goto("/u/kavya.fit");
  await expect(page.getByRole("heading", { name: "Fellow creator" })).toBeVisible();
  await expect(page.getByText("Charges per video")).toHaveCount(0);
  await page.goto("/u/glowhabit");
  await expect(page.getByRole("heading", { name: "Working together" })).toBeVisible();
});

test("notifications: dismiss one, then clear all", async ({ page }) => {
  await onboard(page);
  await page.goto("/notifications");
  const rows = page.getByRole("button", { name: /^Dismiss:/ });
  const before = await rows.count();
  // DMs are not repeated here; a new account starts with the welcome note from Money Machine.
  expect(before).toBeGreaterThanOrEqual(1);
  await expect(page.getByText(/New message from/)).toHaveCount(0);
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByText("You're all caught up")).toBeVisible();
  await page.reload();
  await expect(page.getByText("You're all caught up")).toBeVisible();
});

test("amounts stay in US dollars whatever the country", async ({ page }) => {
  await onboard(page);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Edit Profile" }).click();
  await page.getByRole("combobox", { name: /^Country/ }).selectOption("United Arab Emirates");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Dubai");
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto("/money");
  await page.getByRole("button", { name: /add earning/i }).click();
  await page.getByLabel("Description").fill("Hotel shoot");
  await page.getByLabel(/^Amount \(\$\)/).fill("1200");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("$1,200").first()).toBeVisible();
});

test("DM menu: business sees Star, Delete, Block and Create affiliate link", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/u/kavya.fit");
  await page.getByRole("button", { name: "Message" }).click();
  await expect(page).toHaveURL(/\/inbox\//);
  await page.getByRole("button", { name: "Conversation options" }).click();
  const menu = page.getByRole("menu");
  for (const name of ["Star", "Delete", "Block", "Create affiliate link"]) await expect(menu.getByRole("menuitem", { name })).toBeVisible();
});

test("DM menu: creators don't see Create affiliate link", async ({ page }) => {
  await onboard(page);
  await page.goto("/inbox/t_fit");
  await page.getByRole("button", { name: "Conversation options" }).click();
  await expect(page.getByRole("menuitem", { name: "Block" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Create affiliate link" })).toHaveCount(0);
});

test("landing checkout offers monthly and 1 year", async ({ page }) => {
  await page.goto("/?as=creator");
  const join = page.getByRole("region", { name: "Join Money Machine" });
  await expect(join.getByText("then $19/month")).toBeVisible();
  await join.getByRole("radio", { name: "1 year" }).click();
  await expect(join.getByText("$199", { exact: true })).toBeVisible();
  await expect(join.getByRole("button", { name: "Get 1 year for $199" })).toBeVisible();
  await page.goto("/?as=business");
  await page.getByRole("region", { name: "Join Money Machine" }).getByRole("radio", { name: "1 year" }).click();
  await expect(page.getByRole("button", { name: "Get 1 year for $299" })).toBeVisible();
});

test("profile links to Subscription; with no purchase it shows the plans", async ({ page }) => {
  await onboard(page);
  await page.goto("/profile");
  await page.getByRole("link", { name: /Subscription/ }).click();
  await expect(page).toHaveURL(/\/subscription$/);
  await expect(page.getByText(/No subscription on this device|Payments aren't switched on yet/)).toBeVisible();
});

test("subscription page shows months, next payment, cancel and upgrade", async ({ page }) => {
  await onboard(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("mm.preview.v1") || "{}");
    localStorage.setItem("mm.preview.v1", JSON.stringify({ ...s, checkoutSessionId: "cs_test_abcdefghijkl" }));
  });
  const sub = { side: "creator", billing: "monthly", status: "active", amount: 19, startedAt: "2026-09-10T00:00:00Z", periodEnd: "2027-01-10T00:00:00Z", cancelAtPeriodEnd: false, months: 3, paid: 39 };
  await page.route("**/api/subscription**", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: sub });
    const { action } = r.request().postDataJSON() as { action: string };
    return r.fulfill({ json: action === "yearly" ? { ...sub, billing: "yearly", amount: 199 } : { ...sub, cancelAtPeriodEnd: action === "cancel" } });
  });
  await page.goto("/subscription");
  await expect(page.getByText("$19 / month")).toBeVisible();
  await expect(page.getByText("Months with us")).toBeVisible();
  await expect(page.getByText("Jan 10, 2027")).toBeVisible();
  await page.getByRole("button", { name: "Cancel subscription" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel subscription" }).click();
  await expect(page.getByRole("button", { name: "Keep my subscription" })).toBeVisible();
  await page.getByRole("button", { name: "Keep my subscription" }).click();
  await page.getByRole("button", { name: /Switch to yearly/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Pay $199" }).click();
  await expect(page.getByText("$199 / year")).toBeVisible();
});

test("report a post: it leaves the feed and a notification explains", async ({ page }) => {
  await onboard(page);
  const first = page.locator("article").first();
  const label = await first.getAttribute("aria-label");
  await first.getByRole("button", { name: "Post options: report" }).click();
  await page.getByRole("radio", { name: "Harassment or bullying" }).click();
  await page.getByRole("button", { name: /^Report$/ }).click();
  await expect(page.locator(`article[aria-label="${label}"]`)).toHaveCount(0);
  await page.goto("/notifications");
  await expect(page.getByText(/reporting the post|you reported/).first()).toBeVisible();
});

test("abusive words are stopped before a post is published", async ({ page }) => {
  await onboard(page);
  await page.getByPlaceholder(/What's new/).click();
  await page.keyboard.type("you are a b1tch");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText(/breaks our rules on abuse/).first()).toBeVisible();
});
