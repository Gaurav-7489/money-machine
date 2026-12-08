import { expect, test, type Page } from "@playwright/test";

async function onboard(page: Page, role: "Creator" | "Business" = "Creator") {
  await page.goto("/");
  await page.goto("/onboarding");
  await page.getByText(role, { exact: true }).click();
  await page.getByLabel(role === "Business" ? "Brand name" : "Your name").fill(role === "Business" ? "Test Brand" : "Test Creator");
  await page.getByLabel("Username").fill(role === "Business" ? "testbrand" : "testcreator");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skincare" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: role === "Business" ? "Skincare" : "Brand deals" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("combobox", { name: /^Country/ }).selectOption("India");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Maharashtra");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /skip for now/i }).click();
  await expect(page).toHaveURL(/\/home$/);
}

test("manifest is installable-shaped", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBeTruthy();
  const m = await res.json();
  expect(m.display).toBe("standalone");
  expect(m.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBeTruthy();
});

test("onboarding validates input", async ({ page }) => {
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
});

test("creator can record income and reach a badge level", async ({ page }) => {
  await onboard(page);
  await page.goto("/money");
  await expect(page.getByText("No income recorded yet")).toBeVisible();
  await page.getByRole("button", { name: /add earning/i }).click();
  await page.getByLabel("Description").fill("Skincare collab");
  await page.getByLabel("Amount ($)").fill("6000");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Skincare collab")).toBeVisible();
  await expect(page.getByText("$6,000").first()).toBeVisible();
  await page.goto("/badges");
  await expect(page.getByRole("heading", { name: "Level 1" }).or(page.getByText("Level 1", { exact: true })).first()).toBeVisible();
  await expect(page.getByText("LEVEL 30")).toBeVisible();
  await expect(page.getByText("$12,000,000")).toBeVisible();
});

test("business can publish an affiliate program", async ({ page }) => {
  await onboard(page, "Business");
  await page.goto("/affiliates/new");
  await page.getByLabel("Program name").fill("Test Brand Affiliate");
  await page.getByLabel("Lowest price per sale").fill("100");
  await page.getByLabel("Highest price per sale").fill("250");
  await page.getByLabel("Description").fill("Promote our products to your audience.");
  await page.getByLabel("Terms").fill("Commission on confirmed sales only.");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/\/affiliates$/);
  await expect(page.getByText("Test Brand Affiliate")).toBeVisible();
  await expect(page.getByText("$100 – $250 per sale").first()).toBeVisible();
});

test("app pages redirect to welcome without a profile", async ({ page }) => {
  await page.goto("/money");
  await expect(page).toHaveURL(/\/$/);
});
