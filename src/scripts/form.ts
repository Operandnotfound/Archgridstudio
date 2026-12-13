/**
 * Enquiry form — accessible inline validation and a JSON POST to the PHP API.
 * Without JavaScript the same form posts natively and the API responds with a
 * redirect to /thank-you/, so submission never depends on this file.
 */

interface FieldRule {
  name: string;
  validate: (value: string, form: HTMLFormElement) => string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const rules: FieldRule[] = [
  { name: 'name', validate: (v) => (v.trim().length >= 2 ? '' : 'Please enter your name.') },
  { name: 'email', validate: (v) => (EMAIL.test(v.trim()) ? '' : 'Please enter a valid email address.') },
  {
    name: 'contact_method',
    validate: (v) => (v ? '' : 'Choose how you would like to be contacted.'),
  },
  { name: 'location', validate: (v) => (v.trim().length >= 2 ? '' : 'Please tell us where the project is.') },
  {
    name: 'brief',
    validate: (v) => (v.trim().length >= 20 ? '' : 'A short brief of at least 20 characters helps us respond usefully.'),
  },
];

function setError(form: HTMLFormElement, field: string, message: string): void {
  const slot = form.querySelector<HTMLElement>(`[data-error-for="${field}"]`);
  if (slot) slot.textContent = message;
  const wrapper = form.querySelector<HTMLElement>(`[data-field="${field}"]`);
  wrapper?.classList.toggle('field--invalid', Boolean(message));
  const input = form.querySelector<HTMLElement>(`[name="${field}"]`);
  if (input) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}

export function initEnquiryForm(): void {
  document.querySelectorAll<HTMLFormElement>('[data-enquiry-form]').forEach((form) => {
    const status = form.parentElement?.querySelector<HTMLElement>('[data-form-error]') ?? null;
    const submit = form.querySelector<HTMLButtonElement>('[data-submit]');

    const readValue = (name: string): string => {
      const el = form.elements.namedItem(name);
      if (el instanceof RadioNodeList) return el.value;
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
        return el.value;
      }
      return '';
    };

    const validateAll = (): boolean => {
      let firstInvalid: HTMLElement | null = null;
      for (const rule of rules) {
        const message = rule.validate(readValue(rule.name), form);
        setError(form, rule.name, message);
        if (message && !firstInvalid) {
          firstInvalid = form.querySelector<HTMLElement>(`[name="${rule.name}"]`);
        }
      }

      const type = form.querySelector<HTMLInputElement>('input[name="project_type"]:checked');
      setError(form, 'project_type', type ? '' : 'Choose a project type.');
      if (!type && !firstInvalid) {
        firstInvalid = form.querySelector<HTMLElement>('input[name="project_type"]');
      }

      const consent = form.querySelector<HTMLInputElement>('input[name="consent"]');
      setError(form, 'consent', consent?.checked ? '' : 'Please confirm you agree to the privacy terms.');
      if (!consent?.checked && !firstInvalid) firstInvalid = consent;

      const phone = readValue('phone');
      if (readValue('contact_method') !== 'email' && phone.trim().length < 6) {
        setError(form, 'phone', 'Add a number so we can reach you this way.');
        if (!firstInvalid) firstInvalid = form.querySelector<HTMLElement>('[name="phone"]');
      } else {
        setError(form, 'phone', '');
      }

      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: true });
        firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return false;
      }
      return true;
    };

    // Clear an error as soon as the visitor fixes the field.
    form.addEventListener('input', (event) => {
      const target = event.target as HTMLElement;
      const name = target.getAttribute('name');
      if (!name) return;
      const rule = rules.find((r) => r.name === name.replace('[]', ''));
      if (rule && !rule.validate(readValue(rule.name), form)) setError(form, rule.name, '');
    });

    form.addEventListener('submit', async (event) => {
      if (!validateAll()) {
        event.preventDefault();
        return;
      }

      // Let the browser submit natively if fetch is unavailable.
      if (!('fetch' in window) || !('FormData' in window)) return;

      event.preventDefault();
      submit?.classList.add('is-loading');
      if (submit) submit.disabled = true;
      if (status) status.hidden = true;

      const data = new FormData(form);
      const payload: Record<string, unknown> = {};
      const services: string[] = [];
      data.forEach((value, key) => {
        if (key === 'services[]') services.push(String(value));
        else if (key === 'consent') payload.consent = value === '1';
        else payload[key] = value;
      });
      payload.services = services;

      try {
        const response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });

        const body = (await response.json().catch(() => null)) as
          | { ok?: boolean; errors?: Record<string, string>; ref?: string; message?: string }
          | null;

        if (response.ok && body?.ok) {
          const ref = body.ref ? `?ref=${encodeURIComponent(body.ref)}` : '';
          window.location.href = `/thank-you/${ref}`;
          return;
        }

        if (body?.errors) {
          for (const [field, message] of Object.entries(body.errors)) setError(form, field, message);
        }

        if (status) {
          status.textContent =
            body?.message ??
            'We could not send that just now. Please check the highlighted fields, or email us directly.';
          status.hidden = false;
        }
      } catch {
        // Network failure: fall back to the standard POST so the enquiry is not lost.
        form.removeEventListener('submit', () => undefined);
        HTMLFormElement.prototype.submit.call(form);
        return;
      } finally {
        submit?.classList.remove('is-loading');
        if (submit) submit.disabled = false;
      }
    });
  });
}
