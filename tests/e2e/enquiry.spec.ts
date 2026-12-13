import { test, expect, type Page } from '@playwright/test';

/**
 * Enquiry form contract. `/api/enquiry.php` is intercepted so the browser-side
 * behaviour is tested in isolation; the PHP endpoint has its own suite.
 *
 * The form is progressive: three steps with JavaScript, one page without.
 */

const goodBrief =
  'We are renovating a three-bedroom flat and need interiors, false ceilings and flooring across the living and dining areas.';

async function gotoSite(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      'archgrid:consent',
      JSON.stringify({ version: '1.0.0', necessary: true, analytics: false, timestamp: new Date().toISOString() }),
    );
  });
  await page.goto('/contact/');
}

async function completeStepOne(page: Page): Promise<void> {
  await page.fill('[name="name"]', 'Ananya Rao');
  await page.selectOption('[name="contact_method"]', 'email');
  await page.fill('[name="email"]', 'ananya@example.com');
  await page.fill('[name="phone"]', '+91 98100 00000');
}

async function completeStepTwo(page: Page): Promise<void> {
  await page.locator('input[name="project_type"][value="residential"]').check();
  await page.fill('[name="location"]', 'Greater Kailash, New Delhi');
  await page.fill('[name="area"]', '1200');
  await page.locator('input[name="services[]"]').first().check();
  await page.locator('input[name="services[]"]').nth(1).check();
}

test.describe('enquiry form', () => {
  test('uses a native POST fallback and a JSON API action', async ({ page }) => {
    await gotoSite(page);
    const form = page.locator('[data-enquiry-form]');
    await expect(form).toHaveAttribute('method', 'post');
    await expect(form).toHaveAttribute('action', '/api/enquiry.php');
  });

  test('opens on step 1 of 3 with a visible progress line', async ({ page }) => {
    await gotoSite(page);
    await expect(page.locator('[data-step-progress]')).toHaveText('Step 1 of 3');
    await expect(page.locator('[data-form-step="1"]')).toBeVisible();
    await expect(page.locator('[data-form-step="2"]')).toBeHidden();
    await expect(page.locator('[data-submit]')).toBeHidden();
  });

  test('validates each step before advancing', async ({ page }) => {
    await gotoSite(page);
    await page.locator('[data-step-next]').click();
    await expect(page.locator('[data-error-for="name"]')).not.toBeEmpty();
    await expect(page.locator('[name="name"]')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[name="name"]')).toBeFocused();
    await expect(page.locator('[data-form-step="2"]')).toBeHidden();
  });

  test('validates email format before advancing', async ({ page }) => {
    let posted = false;
    await page.route('**/api/enquiry.php', (route) => {
      posted = true;
      return route.fulfill({ status: 200, body: JSON.stringify({ ok: true, ref: 'TEST-1' }) });
    });
    await gotoSite(page);
    await page.fill('[name="name"]', 'Ananya Rao');
    await page.selectOption('[name="contact_method"]', 'email');
    await page.fill('[name="email"]', 'not-an-email');
    await page.locator('[data-step-next]').click();
    await expect(page.locator('[data-error-for="email"]')).toContainText(/valid email/i);
    expect(posted).toBe(false);
  });

  test('walks three steps, posts JSON and redirects to thank-you', async ({ page }) => {
    const captured: { payload: Record<string, unknown> | null } = { payload: null };
    await page.route('**/api/enquiry.php', async (route) => {
      captured.payload = JSON.parse(route.request().postData() ?? '{}') as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, ref: 'AGS-2026-0001' }),
      });
    });

    await gotoSite(page);
    await completeStepOne(page);
    await page.locator('[data-step-next]').click();

    await expect(page.locator('[data-step-progress]')).toHaveText('Step 2 of 3');
    await completeStepTwo(page);
    await page.locator('[data-step-next]').click();

    await expect(page.locator('[data-step-progress]')).toHaveText('Step 3 of 3');
    await expect(page.locator('[data-submit]')).toBeVisible();
    await expect(page.locator('[data-step-next]')).toBeHidden();

    await page.fill('[name="brief"]', goodBrief);
    await page.locator('input[name="consent"]').check();

    await Promise.all([page.waitForURL(/\/thank-you\//), page.locator('[data-submit]').click()]);

    expect(captured.payload).not.toBeNull();
    const sent = captured.payload as Record<string, unknown>;
    expect(sent.name).toBe('Ananya Rao');
    expect(sent.email).toBe('ananya@example.com');
    expect(sent.project_type).toBe('residential');
    expect(Array.isArray(sent.services)).toBe(true);
    expect((sent.services as string[]).length).toBe(2);
    expect(sent.consent).toBe(true);
    expect(String(sent.form_started)).toMatch(/^\d{13}$/);

    await expect(page.locator('main h1')).toContainText(/thank/i);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    // Peak-end: the bloom is decorative and must not interfere with content.
    await expect(page.locator('.bloom')).toHaveAttribute('aria-hidden', 'true');
  });

  test('can go back a step without losing answers', async ({ page }) => {
    await gotoSite(page);
    await completeStepOne(page);
    await page.locator('[data-step-next]').click();
    await page.locator('[data-step-prev]').click();
    await expect(page.locator('[data-step-progress]')).toHaveText('Step 1 of 3');
    await expect(page.locator('[name="name"]')).toHaveValue('Ananya Rao');
    await expect(page.locator('[name="email"]')).toHaveValue('ananya@example.com');
  });

  test('jumps back to the offending step when the API rejects a field', async ({ page }) => {
    await page.route('**/api/enquiry.php', (route) =>
      route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: false,
          message: 'Please check the highlighted fields.',
          errors: { email: 'That email address looks incomplete.' },
        }),
      }),
    );

    await gotoSite(page);
    await completeStepOne(page);
    await page.locator('[data-step-next]').click();
    await completeStepTwo(page);
    await page.locator('[data-step-next]').click();
    await page.fill('[name="brief"]', goodBrief);
    await page.locator('input[name="consent"]').check();
    await page.locator('[data-submit]').click();

    await expect(page.locator('[data-error-for="email"]')).toContainText(/incomplete/i);
    await expect(page.locator('[data-step-progress]')).toHaveText('Step 1 of 3');
    await expect(page.locator('[data-form-error]')).toBeVisible();
    await expect(page.locator('[data-submit]')).toBeEnabled();
    await expect(page).toHaveURL(/\/contact\/$/);
  });

  test('services are offered in the three Miller clusters', async ({ page }) => {
    await gotoSite(page);
    await completeStepOne(page);
    await page.locator('[data-step-next]').click();
    const labels = await page.locator('.cluster-picker__label').allInnerTexts();
    expect(labels).toEqual(expect.arrayContaining(['Spaces', 'Finishes and joinery', 'Envelope and systems']));
    expect(await page.locator('input[name="services[]"]').count()).toBeGreaterThanOrEqual(10);
  });

  test('honeypot field is present, hidden from assistive tech and focus', async ({ page }) => {
    await gotoSite(page);
    const honey = page.locator('.honeypot input').first();
    await expect(honey).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('.honeypot')).toHaveAttribute('aria-hidden', 'true');
  });

  test('works without JavaScript: one page, native POST, all steps visible', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/contact/');
    const form = page.locator('form');
    await expect(form).toHaveAttribute('action', '/api/enquiry.php');
    await expect(form).toHaveAttribute('method', 'post');
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    await expect(page.locator('[data-form-step="1"]')).toBeVisible();
    await expect(page.locator('[data-form-step="3"]')).toBeVisible();
    await expect(page.locator('[data-step-progress]')).toBeHidden();
    const consent = page.locator('input[name="consent"]');
    await expect(consent).not.toBeChecked();
    await context.close();
  });
});
