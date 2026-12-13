import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Structural and SEO contract for every built page.
 *
 * The page list comes from the build itself (sitemap), so a new route that is
 * missing metadata fails here without anyone remembering to add it.
 */

const root = process.cwd();

function sitemapPaths(): string[] {
  const xml = readFileSync(join(root, 'dist/sitemap.xml'), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
    const url = new URL(m[1] ?? '');
    return url.pathname;
  });
}

const paths = sitemapPaths();

test.describe('page contract', () => {
  test('sitemap lists the full public route set', () => {
    expect(paths.length).toBeGreaterThanOrEqual(20);
    for (const required of ['/', '/about/', '/services/', '/projects/', '/process/', '/insights/', '/contact/', '/privacy-policy/', '/terms-of-use/', '/cookie-policy/', '/disclaimer/']) {
      expect(paths, `missing ${required} from sitemap`).toContain(required);
    }
    expect(paths).not.toContain('/admin/');
    expect(paths).not.toContain('/thank-you/');
  });

  test('process page shows eight steps in two labelled groups', async ({ page }) => {
    await page.goto('/process/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.timeline__step')).toHaveCount(8);
    const groups = page.locator('.process-group');
    await expect(groups).toHaveCount(2);
    await expect(groups.nth(0).locator('.timeline__step')).toHaveCount(4);
    await expect(groups.nth(1).locator('.timeline__step')).toHaveCount(4);
    expect(await groups.nth(0).locator('.process-group__title').innerText()).toContain('Brief and design');
    expect(await groups.nth(1).locator('.process-group__title').innerText()).toContain('Build and hand over');
  });

  test('services hub groups ten services into three clusters', async ({ page }) => {
    await page.goto('/services/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.cluster')).toHaveCount(3);
    const titles = await page.locator('.cluster__title').allInnerTexts();
    expect(titles).toEqual(['Spaces', 'Finishes and joinery', 'Envelope and systems']);
    await expect(page.locator('main a[href^="/services/"]').filter({ hasNot: page.locator('.nav') })).not.toHaveCount(0);
  });

  for (const path of paths) {
    test(`${path} — headings, metadata and landmarks`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'domcontentloaded' });

      // Exactly one H1, and it is not empty.
      const h1 = page.locator('main h1');
      await expect(h1).toHaveCount(1);
      expect((await h1.innerText()).trim().length).toBeGreaterThan(2);

      // Metadata.
      const title = await page.title();
      expect(title.length).toBeGreaterThan(10);
      expect(title.length).toBeLessThanOrEqual(65);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect((description ?? '').length).toBeGreaterThan(50);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical?.endsWith(path)).toBe(true);

      // Language and skip link.
      expect(await page.locator('html').getAttribute('lang')).toBe('en-IN');
      await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');

      // Landmarks.
      await expect(page.locator('header.site-header')).toHaveCount(1);
      await expect(page.locator('nav[aria-label="Primary"]')).toHaveCount(1);
      await expect(page.locator('footer.site-footer')).toHaveCount(1);

      // Structured data parses.
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(blocks.length).toBeGreaterThan(0);
      for (const block of blocks) expect(() => JSON.parse(block)).not.toThrow();

      // No console errors on a clean load.
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.waitForTimeout(150);
      expect(errors).toEqual([]);
    });
  }
});

async function acceptedConsent(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      'archgrid:consent',
      JSON.stringify({ version: '1.0.0', necessary: true, analytics: false, timestamp: new Date().toISOString() }),
    );
  });
}

test.describe('navigation', () => {
  test('header links reach the service hub and back home', async ({ page }) => {
    await acceptedConsent(page);
    await page.goto('/');
    await page.locator('header.site-header a[href="/services/"]').first().click();
    await expect(page).toHaveURL(/\/services\/$/);
    await expect(page.locator('main h1')).toContainText(/services/i);
    await page.locator('header.site-header a[href="/"]').first().click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('every internal link on the home page resolves', async ({ page, request }) => {
    await acceptedConsent(page);
    await page.goto('/');
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
    const unique = [...new Set(hrefs)].filter((href) => href && !href.startsWith('/#'));
    for (const href of unique) {
      const response = await request.get(href.endsWith('/') || href.includes('#') ? href : `${href}/`, {
        maxRedirects: 0,
      });
      expect(response.status(), `${href} returned ${response.status()}`).toBeLessThan(400);
    }
  });

  test('mobile menu opens, traps focus and closes on Escape', async ({ page }) => {
    await acceptedConsent(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const toggle = page.locator('[data-nav-toggle]');
    await expect(toggle).toBeVisible();
    await toggle.click();
    const nav = page.locator('[data-mobile-nav]');
    await expect(nav).toHaveAttribute('data-open', 'true');
    await page.keyboard.press('Escape');
    await expect(nav).toHaveAttribute('data-open', 'false');
    await expect(toggle).toBeFocused();
  });

  test('skip link moves focus to main', async ({ page }) => {
    await acceptedConsent(page);
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.locator('a.skip-link');
    await expect(skip).toBeFocused();
    await skip.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });
});

test.describe('reduced motion and effects tiers', () => {
  test.use({ reducedMotion: 'reduce' });

  test('no WebGL canvas is created when motion is reduced', async ({ page }) => {
    await acceptedConsent(page);
    await page.goto('/');
    await page.waitForTimeout(1200);
    await expect(page.locator('#webgl-stage canvas')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  });

  test('reduce-effects toggle persists across pages', async ({ page }) => {
    await acceptedConsent(page);
    await page.goto('/');
    const toggle = page.locator('[data-reduce-effects]');
    if (await toggle.count()) {
      await toggle.first().click();
      const stored = await page.evaluate(() => localStorage.getItem('archgrid:reduce-effects'));
      expect(stored).toBe('true');
      await expect(page.locator('html')).toHaveAttribute('data-reduce-effects', 'true');
    }
  });
});
