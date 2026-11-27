import { expect, test, type Page } from "@playwright/test";
import { mockValuationApi } from "./helpers/valuationPageMock";

// Spec 2026-10-14 §1 (D9) and §7 test 6: a fixed 48px top bar replaces the left sidebar.
// 2026-11-28: the bar holds the logo, the current page name, ☰ and the language toggle; ☰ opens a grouped panel.
const bar = (page: Page) => page.locator("#app-topnav");
const panel = (page: Page) => page.locator("#app-nav-panel");
const menuButton = (page: Page) => bar(page).getByRole("button", { name: "Menu", exact: true });
const groupButton = (page: Page, group: string) => panel(page).getByRole("button", { name: group, exact: true });
const flyout = (page: Page, group: string) => panel(page).getByRole("navigation", { name: group, exact: true });
const GROUP = { market: "Markets", signals: "Signals", corporate: "Companies & Valuation", portfolio: "Portfolio" };

async function gotoValuation(page: Page) {
  await mockValuationApi(page);
  await page.goto("/valuation", { waitUntil: "domcontentloaded" });
  await expect(bar(page)).toBeVisible({ timeout: 60_000 });
}

test.describe("the top bar at 1280x720", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("is 48px tall at the top, content starts below it, and it stays put on scroll", async ({ page }) => {
    await gotoValuation(page);
    expect(await bar(page).boundingBox()).toMatchObject({ y: 0, height: 48 });
    const first = await page.locator("main > *").first().boundingBox();
    expect(first, "main has content").not.toBeNull();
    expect(first!.y, "content is not under the bar").toBeGreaterThanOrEqual(48);
    await page.evaluate(() => {
      document.body.style.minHeight = "3000px";
      window.scrollTo(0, 800);
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect((await bar(page).boundingBox())!.y).toBe(0);
  });

  test("the bar has no page icon row: only the logo, the current page name and ☰", async ({ page }) => {
    await gotoValuation(page);
    // The panel is hidden, so any link still reachable in the bar would be an icon-row link.
    await expect(bar(page).getByRole("link")).toHaveCount(0);
    await expect(page.getByTestId("topnav-current")).toHaveText("Valuation");
    await expect(menuButton(page)).toBeVisible();
    expect(await bar(page).boundingBox()).toMatchObject({ y: 0, height: 48 });
    const fit = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(fit.scrollWidth, "no horizontal page scroll").toBeLessThanOrEqual(fit.clientWidth);
  });

  test("hovering the menu cluster does not open the panel", async ({ page }) => {
    await gotoValuation(page);
    await expect(panel(page)).toBeHidden();
    await page.getByTestId("topnav-menu").hover();
    await page.waitForTimeout(200);
    await expect(panel(page)).toBeHidden();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("☰ click toggles the panel; the pointer leaving does not close it", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
    await expect(panel(page)).toBeVisible();
    await page.mouse.move(640, 650);
    await page.waitForTimeout(400);
    await expect(panel(page), "the open panel stays open when the pointer leaves").toBeVisible();
    await menuButton(page).click();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
    await expect(panel(page)).toBeHidden();
  });

  test("☰ opens the grouped panel with the current page's group expanded", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    for (const group of Object.values(GROUP)) await expect(groupButton(page, group)).toBeVisible();
    await expect(groupButton(page, GROUP.corporate)).toHaveAttribute("aria-expanded", "true");
    await expect(groupButton(page, GROUP.market)).toHaveAttribute("aria-expanded", "false");
    const corporate = flyout(page, GROUP.corporate);
    await expect(corporate.getByRole("link", { name: "Valuation", exact: true })).toBeVisible();
    await expect(corporate.getByRole("link", { name: "Cases", exact: true })).toBeVisible();
    await expect(corporate.getByRole("link", { name: "Corporate Analysis", exact: true })).toBeVisible();
    // 2026-11-28 (owner): the "Powered by" caption was removed from the panel.
    await expect(panel(page).getByText("Powered by", { exact: false })).toHaveCount(0);
  });

  test("the grouped panel is translated", async ({ page }) => {
    await gotoValuation(page);
    await page.getByRole("button", { name: "한국어" }).click();
    await bar(page).getByRole("button", { name: "메뉴", exact: true }).click();
    await expect(bar(page).getByRole("button", { name: "메뉴", exact: true })).toHaveAttribute("aria-expanded", "true");
    for (const name of ["시장", "신호", "기업·가치평가", "포트폴리오"]) {
      await expect(groupButton(page, name)).toBeVisible();
    }
  });

  test("each group's flyout lists its pages, and all 11 pages are reachable", async ({ page }) => {
    const expected: Record<string, string[]> = {
      [GROUP.market]: ["/", "/news", "/events"],
      [GROUP.signals]: ["/signals", "/alerts"],
      [GROUP.corporate]: ["/corporate", "/valuation", "/cases"],
      [GROUP.portfolio]: ["/portfolio", "/monte-carlo", "/decisions"],
    };
    await gotoValuation(page);
    await menuButton(page).click();
    const seen: string[] = [];
    for (const [group, hrefs] of Object.entries(expected)) {
      await groupButton(page, group).hover();
      await expect(groupButton(page, group)).toHaveAttribute("aria-expanded", "true");
      await expect(flyout(page, group)).toBeVisible();
      const links = await flyout(page, group).getByRole("link").evaluateAll((els) => els.map((el) => el.getAttribute("href")));
      expect(links, group).toEqual(hrefs);
      seen.push(...hrefs);
      for (const other of Object.keys(expected).filter((g) => g !== group)) {
        await expect(flyout(page, other), `${other} flyout is closed`).toBeHidden();
      }
    }
    expect(new Set(seen).size).toBe(11);
  });

  test("keyboard focus on a group header opens its flyout; Escape returns focus to ☰", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await groupButton(page, GROUP.market).focus();
    await expect(flyout(page, GROUP.market)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });

  test("Escape and an outside click close it", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await menuButton(page).click();
    await expect(panel(page)).toBeVisible();
    await page.mouse.click(640, 650);
    await expect(panel(page)).toBeHidden();
  });

  test("an outside click also closes an open group flyout", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await groupButton(page, GROUP.portfolio).click();
    await expect(flyout(page, GROUP.portfolio)).toBeVisible();
    await page.mouse.click(640, 650);
    await expect(panel(page)).toBeHidden();
    await expect(flyout(page, GROUP.portfolio)).toBeHidden();
  });

  test("navigating from the panel closes it", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await expect(flyout(page, GROUP.corporate)).toBeVisible();
    await panel(page).getByRole("link", { name: "Cases" }).click();
    await expect(page).toHaveURL(/\/cases$/, { timeout: 60_000 });
    await expect(panel(page)).toBeHidden();
  });

  test("after navigating from a flyout, the next open expands the new page's group", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await groupButton(page, GROUP.portfolio).click();
    await flyout(page, GROUP.portfolio).getByRole("link", { name: "Decision Log", exact: true }).click();
    await expect(page).toHaveURL(/\/decisions$/, { timeout: 60_000 });
    await expect(flyout(page, GROUP.portfolio)).toBeHidden();
    await menuButton(page).click();
    await expect(groupButton(page, GROUP.portfolio)).toHaveAttribute("aria-expanded", "true");
    await expect(flyout(page, GROUP.portfolio)).toBeVisible();
  });

  test("the language toggle does not open the menu", async ({ page }) => {
    await gotoValuation(page);
    await page.getByRole("button", { name: "한국어" }).click();
    // The icon row is gone (2026-11-28); the bar's page name shows the switch instead.
    await expect(page.getByTestId("topnav-current")).toHaveText("가치평가");
    await page.waitForTimeout(200);
    await expect(panel(page)).toBeHidden();
  });

  test("an open menu does not reopen when history returns to its page", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await panel(page).getByRole("link", { name: "Cases" }).click();
    await expect(page).toHaveURL(/\/cases$/, { timeout: 60_000 });
    await menuButton(page).click();
    await expect(panel(page)).toBeVisible();
    // Browser back is not a panel link, so the open state survives it unless it is cleared.
    await page.goBack();
    await expect(page).toHaveURL(/\/valuation$/, { timeout: 60_000 });
    await expect(panel(page)).toBeHidden();
    await page.goForward();
    await expect(page).toHaveURL(/\/cases$/, { timeout: 60_000 });
    await expect(panel(page)).toBeHidden();
  });

  test("Escape with focus on a panel link returns focus to ☰", async ({ page }) => {
    await gotoValuation(page);
    await menuButton(page).click();
    await panel(page).getByRole("link", { name: "Cases" }).focus();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });
});

test.describe("below 768px", () => {
  test.use({ viewport: { width: 600, height: 800 } });

  test("the bar shows the page name and ☰; hover does not open the menu, ☰ does", async ({ page }) => {
    await gotoValuation(page);
    await expect(page.getByTestId("topnav-current")).toHaveText("Valuation");
    await page.getByTestId("topnav-menu").hover();
    await page.waitForTimeout(200);
    await expect(panel(page)).toBeHidden();
    await menuButton(page).click();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
    await groupButton(page, GROUP.portfolio).click();
    await expect(panel(page).getByRole("link", { name: "Portfolio", exact: true })).toBeVisible();
  });
});
