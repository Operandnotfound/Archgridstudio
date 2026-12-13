/**
 * Enquiry form — progressive three-step flow with a JSON POST to the PHP API.
 *
 * Progressive enhancement, in this order:
 *   no JS  → the three steps are plain fieldsets, all visible, one native POST;
 *   JS     → one step at a time, per-step validation, "Step n of 3" progress;
 *   fetch  → JSON POST with inline errors, loading state, thank-you redirect.
 * A network failure falls back to the native POST so an enquiry is never lost.
 */

interface FieldRule {
  name: string;
  validate: (value: string) => string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const rules: FieldRule[] = [
  { name: 'name', validate: (v) => (v.trim().length >= 2 ? '' : 'Please enter your name.') },
  { name: 'email', validate: (v) => (EMAIL.test(v.trim()) ? '' : 'Please enter a valid email address.') },
  { name: 'contact_method', validate: (v) => (v ? '' : 'Choose how you would like to be contacted.') },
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


/**
 * Chat-to-form handoff. The assistant links to /contact/?topic=<intent id>; the
 * topic is a fixed id from the knowledge base, so nothing the visitor typed is
 * ever put in a URL. The matching service is ticked and the brief gets a short,
 * editable opening line. Without JavaScript the parameter is simply ignored and
 * the form works as normal.
 */
const TOPICS: Record<string, { label: string; service?: string }> = {
  'svc-interior': { label: 'interior design and execution', service: 'interior-design-and-execution' },
  'svc-ceiling': { label: 'false ceiling and electrical work', service: 'false-ceiling-and-electrical' },
  'svc-tiles': { label: 'tiles and flooring', service: 'tiles-and-flooring' },
  'svc-epoxy': { label: 'epoxy flooring', service: 'epoxy-flooring' },
  'svc-aluminium': { label: 'aluminium and glass work', service: 'aluminium-and-glass' },
  'svc-wood': { label: 'wooden and modular work', service: 'wooden-and-modular' },
  'svc-wall': { label: 'wall design and finishes', service: 'wall-design-and-finishes' },
  'svc-commercial': { label: 'a commercial interior project', service: 'commercial-projects' },
  'svc-residential': { label: 'a residential interior project', service: 'residential-projects' },
  'svc-hvac': { label: 'HVAC coordination', service: 'hvac-solutions' },
  quotation: { label: 'what a quotation includes' },
  documentation: { label: 'project documentation' },
  process: { label: 'the eight-step process' },
  pricing: { label: 'budget and quotation' },
  timelines: { label: 'programme and start dates' },
  warranty: { label: 'warranty and aftercare' },
  'human-handoff': { label: 'speaking to the team' },
  portfolio: { label: 'the design gallery' },
};

function applyTopic(form: HTMLFormElement): void {
  const topic = new URLSearchParams(window.location.search).get('topic');
  if (!topic || !Object.hasOwn(TOPICS, topic)) return;
  const entry = TOPICS[topic];
  if (!entry) return;

  if (entry.service) {
    const chip = form.querySelector<HTMLInputElement>(`input[name="services[]"][value="${entry.service}"]`);
    if (chip && !chip.checked) chip.checked = true;
  }

  const brief = form.querySelector<HTMLTextAreaElement>('[name="brief"]');
  const opening = `I would like to ask about ${entry.label}.`;
  if (brief && brief.value.trim() === '') {
    brief.value = `${opening}\n\n`;
    brief.setSelectionRange(brief.value.length, brief.value.length);
  }

  const note = form.querySelector<HTMLElement>('[data-topic-note]');
  if (note) {
    note.textContent = `Carried over from the assistant: ${entry.label}. Edit anything you like before sending.`;
    note.hidden = false;
  }
}


/**
 * Preview only: nothing is sent anywhere. The visitor sees exactly what a real
 * submission looks like, and the panel says plainly that this is a demonstration.
 */
function showPreviewConfirmation(form: HTMLFormElement): void {
  const panel = form.parentElement?.querySelector<HTMLElement>('[data-preview-success]');
  if (!panel) return;
  const summary = panel.querySelector<HTMLElement>('[data-preview-summary]');
  const name = form.querySelector<HTMLInputElement>('[name="name"]')?.value.trim() ?? '';
  const type = form.querySelector<HTMLInputElement>('input[name="project_type"]:checked')?.value ?? '';
  if (summary) {
    summary.textContent = [name ? `Thank you, ${name}.` : 'Thank you.', type ? `Your ${type} project would now be with the studio.` : 'Your enquiry would now be with the studio.'].join(' ');
  }
  form.hidden = true;
  panel.hidden = false;
  panel.focus?.();
  panel.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

export function initEnquiryForm(): void {
  // The GitHub Pages client preview has no PHP, so the form validates and then
  // shows a demonstration confirmation instead of pretending to deliver.
  const preview = document.documentElement.dataset.preview === 'true';
  document.querySelectorAll<HTMLFormElement>('[data-enquiry-form]').forEach((form) => {
    applyTopic(form);
    const status = form.parentElement?.querySelector<HTMLElement>('[data-form-error]') ?? null;
    const submit = form.querySelector<HTMLButtonElement>('[data-submit]');
    const steps = [...form.querySelectorAll<HTMLFieldSetElement>('[data-form-step]')];
    const prevBtn = form.querySelector<HTMLButtonElement>('[data-step-prev]');
    const nextBtn = form.querySelector<HTMLButtonElement>('[data-step-next]');
    const progress = form.querySelector<HTMLElement>('[data-step-progress]');
    const dots = [...form.querySelectorAll<HTMLElement>('[data-step-dot]')];
    const stepper = steps.length > 1 && Boolean(prevBtn && nextBtn && submit);
    let current = 0;

    const readValue = (name: string): string => {
      const el = form.elements.namedItem(name);
      if (el instanceof RadioNodeList) return el.value;
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
        return el.value;
      }
      return '';
    };

    const focusProblem = (el: HTMLElement | null): void => {
      if (!el) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    /**
     * Validates every field inside `scope` (the whole form, or one step) and
     * returns the first invalid control so the caller can focus it.
     */
    const validateScope = (scope: HTMLElement): HTMLElement | null => {
      let firstInvalid: HTMLElement | null = null;

      for (const rule of rules) {
        if (!scope.querySelector(`[name="${rule.name}"]`)) continue;
        const message = rule.validate(readValue(rule.name));
        setError(form, rule.name, message);
        if (message && !firstInvalid) firstInvalid = form.querySelector<HTMLElement>(`[name="${rule.name}"]`);
      }

      if (scope.querySelector('input[name="project_type"]')) {
        const type = form.querySelector<HTMLInputElement>('input[name="project_type"]:checked');
        setError(form, 'project_type', type ? '' : 'Choose a project type.');
        if (!type && !firstInvalid) firstInvalid = form.querySelector<HTMLElement>('input[name="project_type"]');
      }

      if (scope.querySelector('input[name="consent"]')) {
        const consent = form.querySelector<HTMLInputElement>('input[name="consent"]');
        setError(form, 'consent', consent?.checked ? '' : 'Please confirm you agree to the privacy terms.');
        if (!consent?.checked && !firstInvalid) firstInvalid = consent;
      }

      if (scope.querySelector('[name="phone"]')) {
        const phone = readValue('phone');
        const method = readValue('contact_method');
        if (method !== 'email' && phone.trim().length < 6) {
          setError(form, 'phone', `Add a number so we can reach you by ${method === 'whatsapp' ? 'WhatsApp' : 'phone'}.`);
          if (!firstInvalid) firstInvalid = form.querySelector<HTMLElement>('[name="phone"]');
        } else {
          setError(form, 'phone', '');
        }
      }

      return firstInvalid;
    };

    // Declared outside the guard so the submit handler can jump back to a step
    // that the API rejected; replaced with the real implementation once the
    // stepper has established that its controls exist.
    let gotoStep = (_index: number): void => {};

    if (stepper) {
      form.dataset.stepper = 'true';

      if (prevBtn && nextBtn && submit) {
        const navPrev = prevBtn;
        const navNext = nextBtn;
        const submitBtn = submit;

        const paintSteps = (): void => {
          steps.forEach((step, index) => {
            step.hidden = index !== current;
          });
          navPrev.hidden = current === 0;
          navNext.hidden = current === steps.length - 1;
          submitBtn.hidden = current !== steps.length - 1;
          if (progress) progress.textContent = `Step ${current + 1} of ${steps.length}`;
          dots.forEach((dot, index) => {
            dot.dataset.state = index < current ? 'done' : index === current ? 'active' : 'todo';
          });
        };

        const focusStep = (): void => {
          const firstField = steps[current]?.querySelector<HTMLElement>('input, select, textarea');
          firstField?.focus({ preventScroll: true });
          steps[current]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        };

        gotoStep = (index: number): void => {
          current = index;
          paintSteps();
        };

        paintSteps();

        navNext.addEventListener('click', () => {
          const step = steps[current];
          if (!step) return;
          const problem = validateScope(step);
          if (problem) {
            focusProblem(problem);
            return;
          }
          if (current < steps.length - 1) {
            current += 1;
            paintSteps();
            focusStep();
          }
        });

        navPrev.addEventListener('click', () => {
          if (current === 0) return;
          current -= 1;
          paintSteps();
          const firstField = steps[current]?.querySelector<HTMLElement>('input, select, textarea');
          firstField?.focus({ preventScroll: true });
        });
      }
    }

    // Clear an error as soon as the visitor fixes the field.
    form.addEventListener('input', (event) => {
      const target = event.target as HTMLElement;
      const name = target.getAttribute('name');
      if (!name) return;
      const rule = rules.find((r) => r.name === name.replace('[]', ''));
      if (rule && !rule.validate(readValue(rule.name))) setError(form, rule.name, '');
    });

    form.addEventListener('submit', async (event) => {
      const problem = validateScope(form);
      if (problem) {
        event.preventDefault();
        // If the problem is in an earlier step, take the visitor back to it.
        if (stepper) {
          const index = steps.findIndex((step) => step.contains(problem));
          if (index >= 0 && index !== current) gotoStep(index);
        }
        focusProblem(problem);
        return;
      }

      if (preview) {
        event.preventDefault();
        showPreviewConfirmation(form);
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
          const firstField = Object.keys(body.errors)[0];
          if (stepper && firstField) {
            const index = steps.findIndex((step) => step.querySelector(`[name="${firstField}"]`));
            if (index >= 0 && index !== current) gotoStep(index);
          }
        }

        if (status) {
          status.textContent =
            body?.message ??
            'We could not send that just now. Please check the highlighted fields, or email us directly.';
          status.hidden = false;
        }
      } catch {
        // Network failure: fall back to the standard POST so the enquiry is not lost.
        HTMLFormElement.prototype.submit.call(form);
        return;
      } finally {
        submit?.classList.remove('is-loading');
        if (submit) submit.disabled = false;
      }
    });
  });
}
