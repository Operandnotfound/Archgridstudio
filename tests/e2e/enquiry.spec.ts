import { test, expect } from '@playwright/test';

/**
 * Enquiry form contract. `/api/enquiry.php` is intercepted so the browser-side
 * behaviour is tested in isolation; the PHP endpoint has its own suite.
 */

const goodBrief =
  'We are renovating a three-bedroom flat and need interiors, false ceilings and flooring across the living and dining areas.';

async function gotoSite(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      'archgrid:consent',
      JSON.stringify({ version: '1.0.0', necessary: true, analytics: false, timestamp: new Date().toISOString() }),
    );
  });
  await page.goto('/contact/');
}

test.describe('enquiry form', () => {
  test('uses a native POST fallback and a JSON API action', async ({ page }) => {
    await gotoSite(page);
    const form = page.locator('[data-enquiry-form]');
    await expect(form).toHaveAttribute('method', 'post');
    await expect(form).toHaveAttribute('action', '/api/enquiry.php');
  });

  test('rejects an empty submit with inline, focused errors', async ({ page }) => {
    await gotoSite(page);
    await page.locator('[data-submit]').click();
    await expect(page.locator('[data-error-for="name"]')).not.toBeEmpty();
    await expect(page.locator('[name="name"]')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[name="name"]')).toBeFocused();
  });

  test('validates email format before sending', async ({ page }) => {
    let posted = false;
    await page.route('**/api/enquiry.php', (route) => {
      posted = true;
      return route.fulfill({ status: 200, body: JSON.stringify({ ok: true, ref: 'TEST-1' }) });
    });
    await gotoSite(page);
    await page.fill('[name="name"]', 'Ananya Rao');
    await page.fill('[name="email"]', 'not-an-email');
    await page.locator('[data-submit]').click();
    await expect(page.locator('[data-error-for="email"]')).toContainText(/valid email/i);
    expect(posted).toBe(false);
  });

  test('posts JSON, sends each selected service and redirects to thank-you', async ({ page }) => {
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
    await page.fill('[name="name"]', 'Ananya Rao');
    await page.selectOption('[name="contact_method"]', 'email');
    await page.fill('[name="email"]', 'ananya@example.com');
    await page.fill('[name="phone"]', '+91 98100 00000');
    await page.fill('[name="location"]', 'Greater Kailash, New Delhi');
    await page.fill('[name="area"]', '1200');
    await page.fill('[name="brief"]', goodBrief);
    await page.locator('input[name="project_type"][value="residential"]').check();
    await page.locator('input[name="services[]"]').first().check();
    await page.locator('input[name="services[]"]').nth(1).check();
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
  });

  test('shows a retryable error when the API rejects the submission', async ({ page }) => {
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
    await page.fill('[name="name"]', 'Ananya Rao');
    await page.selectOption('[name="contact_method"]', 'email');
    await page.fill('[name="email"]', 'ananya@example.com');
    await page.fill('[name="location"]', 'New Delhi');
    await page.fill('[name="brief"]', goodBrief);
    await page.locator('input[name="project_type"][value="residential"]').check();
    await page.locator('input[name="consent"]').check();
    await page.locator('[data-submit]').click();

    await expect(page.locator('[data-error-for="email"]')).toContainText(/incomplete/i);
    await expect(page.locator('[data-form-error]')).toBeVisible();
    await expect(page.locator('[data-submit]')).toBeEnabled();
    await expect(page).toHaveURL(/\/contact\/$/);
  });

  test('honeypot field is present, hidden from assistive tech and focus', async ({ page }) => {
    await gotoSite(page);
    const honey = page.locator('.honeypot input').first();
    await expect(honey).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('.honeypot')).toHaveAttribute('aria-hidden', 'true');
  });

  test('works without JavaScript: the form still posts to the API', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/contact/');
    const form = page.locator('form');
    await expect(form).toHaveAttribute('action', '/api/enquiry.php');
    await expect(form).toHaveAttribute('method', 'post');
    // The fallback must not rely on a JS-only button.
    await expect(page.locator('button[type="submit"]')).toHaveCount(1);
    const consent = page.locator('input[name="consent"]');
    await expect(consent).not.toBeChecked();
    await context.close();
  });
});
