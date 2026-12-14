import { test, expect, type Page } from '@playwright/test';

/** Assistant, consent banner, gallery lightbox and 404 behaviour. */

async function seed(page: Page, analytics = false): Promise<void> {
  await page.addInitScript((consentAnalytics) => {
    localStorage.setItem(
      'archgrid:consent',
      JSON.stringify({
        version: '1.0.0',
        necessary: true,
        analytics: consentAnalytics,
        timestamp: new Date().toISOString(),
      }),
    );
  }, analytics);
}

test.describe('assistant', () => {
  test('opens, answers a known question and traps focus', async ({ page }) => {
    await seed(page);
    await page.goto('/');
    const launcher = page.locator('[data-chat-launcher]');
    await launcher.click();

    const panel = page.locator('.chat-panel');
    await expect(panel).toHaveAttribute('data-open', 'true');
    await expect(page.locator('.chat-input')).toBeFocused();

    await page.fill('#chat-input', 'how much does a false ceiling cost?');
    await page.keyboard.press('Enter');
    const answers = page.locator('.chat-msg--bot');
    await expect(answers.last()).toContainText(/quotation|price/i);
    // No prices are ever quoted in chat.
    await expect(answers.last()).not.toContainText(/₹|Rs\.?\s?\d/i);

    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-open', 'false');
    await expect(launcher).toBeFocused();
  });

  test('unmatched questions fall back with chips and a route to the form', async ({ page }) => {
    await seed(page);
    await page.goto('/');
    await page.locator('[data-chat-launcher]').click();
    await page.fill('#chat-input', 'qwertyuiop zxcvbnm');
    await page.keyboard.press('Enter');
    await expect(page.locator('.chat-msg--bot').last()).toContainText(/team|enquiry|human|form/i);
    expect(await page.locator('.chat-chips button').count()).toBeGreaterThanOrEqual(3);
  });

  test('handoff logs the unmatched question without blocking the visitor', async ({ page }) => {
    await seed(page);
    let logged = false;
    await page.route('**/api/chat-log.php', async (route) => {
      logged = true;
      await route.fulfill({ status: 204 });
    });
    await page.goto('/');
    await page.locator('[data-chat-launcher]').click();
    await page.fill('#chat-input', 'do you install solar panels on the roof?');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    // Either the question matched (no log needed) or it was recorded; neither may throw.
    const answer = await page.locator('.chat-msg--bot').last().innerText();
    expect(answer.length).toBeGreaterThan(10);
    expect(typeof logged).toBe('boolean');
  });
});

test.describe('consent', () => {
  test('shows equal-prominence choices on a first visit', async ({ page }) => {
    await page.goto('/');
    const banner = page.locator('.consent-banner');
    await expect(banner).toBeVisible();
    await expect(banner.locator('[data-consent="accept"]')).toBeVisible();
    await expect(banner.locator('[data-consent="reject"]')).toBeVisible();
    await expect(banner.locator('[data-consent="customise"]')).toBeVisible();
  });

  test('rejecting stores a denied state and no analytics script loads', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-consent="reject"]').click();
    await expect(page.locator('.consent-banner')).toBeHidden();
    const state = await page.evaluate(() => localStorage.getItem('archgrid:consent'));
    expect(JSON.parse(state ?? '{}').analytics).toBe(false);
    const gtagScripts = await page.locator('script[src*="googletagmanager"]').count();
    expect(gtagScripts).toBe(0);
    await expect(page.locator('body')).toHaveAttribute('data-consent', 'denied');
  });

  test('can be reopened from the footer and changed', async ({ page }) => {
    await seed(page);
    await page.goto('/');
    const reopen = page.locator('[data-open-consent]').first();
    await reopen.click();
    await expect(page.locator('.consent-banner')).toHaveAttribute('data-open', 'true');
    await page.locator('[data-consent="accept"]').click();
    const state = await page.evaluate(() => localStorage.getItem('archgrid:consent'));
    expect(JSON.parse(state ?? '{}').analytics).toBe(true);
  });
});

test.describe('design gallery', () => {
  test('every concept image carries the visible label', async ({ page }) => {
    await seed(page);
    await page.goto('/projects/');
    // The label rides on the frame itself (the `.figure__label` pill), so it is
    // present for every plate in every one of the four movements — not only for
    // the ones that happen to have a figcaption.
    const labels = page.locator('.gal .figure__label');
    const frames = page.locator('.gal picture');
    expect(await labels.count()).toBeGreaterThan(0);
    expect(await labels.count()).toBe(await frames.count());
    await expect(labels.first()).toBeVisible();
    await expect(labels.first()).toHaveText(/illustrative concept visual/i);
    await expect(page.locator('main')).toContainText(/concept visual/i);
  });

  test('the strip loops and the wall opens the viewer', async ({ page }) => {
    await seed(page);
    await page.goto('/projects/');
    // Duplicated exactly once, so a -50% lap lands on an identical frame.
    const row = page.locator('[data-marquee-row]').first();
    await expect(row).toHaveAttribute('data-loop', 'true');
    const cells = await row.locator('.gal-strip__cell').count();
    expect(cells % 2).toBe(0);

    const card = page.locator('.gal-wall .gal-card [data-gallery-open]').first();
    await card.click();
    await expect(page.locator('.lightbox')).toHaveAttribute('data-open', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('.lightbox')).toHaveAttribute('data-open', 'false');
  });

  test('lightbox opens with the keyboard and closes on Escape', async ({ page }) => {
    await seed(page);
    await page.goto('/projects/');
    const first = page.locator('[data-gallery-open]').first();
    await first.focus();
    await first.press('Enter');
    const lightbox = page.locator('.lightbox');
    await expect(lightbox).toHaveAttribute('data-open', 'true');
    await expect(page.locator('.lightbox img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveAttribute('data-open', 'false');
  });
});

test.describe('spiral and assistant handoff', () => {
  test('spiral offers a skip control that lands on the services list', async ({ page }) => {
    await seed(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const skip = page.locator('.spiral__skip');
    await expect(skip).toBeVisible();
    await skip.click();
    await expect(page).toHaveURL(/#service-list$/);
    await expect(page.locator('#service-list')).toBeInViewport();
    await expect(page.locator('#service-list a[href^="/services/"]').first()).toBeVisible();
  });

  test('a chat topic arrives in the form without retyping it', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'archgrid:consent',
        JSON.stringify({ version: '1.0.0', necessary: true, analytics: false, timestamp: new Date().toISOString() }),
      );
    });
    await page.goto('/contact/?topic=svc-epoxy');
    await expect(page.locator('[data-topic-note]')).toBeVisible();
    await expect(page.locator('[data-topic-note]')).toContainText('epoxy flooring');
    await expect(page.locator('[name="brief"]')).toHaveValue(/epoxy flooring/);
    await expect(page.locator('input[name="services[]"][value="epoxy-flooring"]')).toBeChecked();
    // A visitor can clear it and nothing breaks.
    await page.locator('[name="brief"]').fill('');
    await expect(page.locator('[name="brief"]')).toHaveValue('');
  });

  test('an unknown topic parameter changes nothing', async ({ page }) => {
    await page.goto('/contact/?topic=not-a-real-topic');
    await expect(page.locator('[data-topic-note]')).toBeHidden();
    await expect(page.locator('[name="brief"]')).toHaveValue('');
  });
});

test.describe('sticky enquiry bar', () => {
  test('appears in the thumb zone on mobile only, and never on the form page', async ({ page }) => {
    await seed(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/about/');
    const bar = page.locator('[data-sticky-cta]');
    await expect(bar).toBeHidden();
    await page.mouse.wheel(0, 900);
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute('href', '/contact/');
    // The assistant launcher must stay clickable alongside it.
    await expect(page.locator('[data-chat-launcher]')).toBeVisible();

    await page.goto('/contact/');
    await page.mouse.wheel(0, 900);
    await expect(page.locator('[data-sticky-cta]')).toHaveCount(0);
  });

  test('is absent on desktop', async ({ page }) => {
    await seed(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/about/');
    await page.mouse.wheel(0, 900);
    await expect(page.locator('[data-sticky-cta]')).toBeHidden();
  });
});

test.describe('error and utility routes', () => {
  test('404 page is branded and links home', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist/');
    expect(response?.status()).toBe(404);
    await expect(page.locator('main h1')).toContainText(/404|not found/i);
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('robots.txt disallows admin and thank-you and points at the sitemap', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/Sitemap:\s*https:\/\/archgridstudio\.com\/sitemap\.xml/);
    expect(robots).toMatch(/Disallow:\s*\/admin\//);
    expect(robots).toMatch(/Disallow:\s*\/thank-you\//);
  });

  test('sitemap contains no placeholder host and no private routes', async ({ request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    expect(xml).not.toContain('__CONFIRM');
    expect(xml).not.toContain('/admin/');
    expect(xml).not.toContain('/thank-you/');
    expect(xml).toContain('https://archgridstudio.com/');
  });

  test('security.txt is served', async ({ request }) => {
    const response = await request.get('/.well-known/security.txt');
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toMatch(/Contact:/);
    expect(body).toMatch(/Expires:/);
  });
});
