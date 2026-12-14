/**
 * Floating assistant UI. The matcher and KB are loaded lazily on idle, and the
 * matcher only ever returns fixed strings — no generation, no network call.
 */

import type { Kb, KbIntent, Matcher } from '../lib/chatbot-matcher';

const CONSENT_MSG =
  'I can help with services, the process, quotations or starting an enquiry. I do not collect anything here unless you choose to send an enquiry.';

interface ChatConfig {
  services: string[];
  channels: Array<{ kind: 'phone' | 'whatsapp' | 'email'; label: string }>;
  city: string | null;
  hours: string | null;
}

/** Reads the server-rendered public facts block; falls back to empty facts. */
function readChatConfig(): ChatConfig {
  const empty: ChatConfig = { services: [], channels: [], city: null, hours: null };
  const node = document.getElementById('chat-config');
  if (!node?.textContent) return empty;
  try {
    const parsed = JSON.parse(node.textContent) as Partial<ChatConfig>;
    return {
      services: Array.isArray(parsed.services) ? parsed.services : [],
      channels: Array.isArray(parsed.channels) ? parsed.channels : [],
      city: typeof parsed.city === 'string' ? parsed.city : null,
      hours: typeof parsed.hours === 'string' ? parsed.hours : null,
    };
  } catch {
    return empty;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

export function initChat(): void {
  // Qualified: <html> also carries data-chat-state while the panel is open, and a
  // bare [data-chat] would match the root element first on any re-initialisation.
  const shell = document.querySelector<HTMLElement>('.chat-shell[data-chat]');
  if (!shell) return;

  const launcher = shell.querySelector<HTMLButtonElement>('[data-chat-launcher]');
  const panel = shell.querySelector<HTMLElement>('#chat-panel');
  const log = shell.querySelector<HTMLElement>('[data-chat-log]');
  const form = shell.querySelector<HTMLFormElement>('[data-chat-form]');
  const input = shell.querySelector<HTMLInputElement>('#chat-input');
  const chipsBox = shell.querySelector<HTMLElement>('[data-chat-chips]');
  if (!launcher || !panel || !log || !form || !input || !chipsBox) return;

  let started = false;
  let matcher: Matcher | null = null;
  let kb: Kb | null = null;
  let contactAnswer = '';
  let locationAnswer = '';
  let lastFocus: HTMLElement | null = null;

  const addMessage = (text: string, who: 'bot' | 'user', links?: Array<{ label: string; href: string }>): HTMLElement => {
    const bubble = el('div', `chat-msg chat-msg--${who}`);
    bubble.textContent = text;
    if (links && links.length) {
      const list = el('div');
      list.style.marginTop = '8px';
      list.style.display = 'flex';
      list.style.flexWrap = 'wrap';
      list.style.gap = '8px';
      links.forEach((link) => {
        const a = el('a');
        a.href = link.href;
        a.textContent = link.label;
        a.style.fontSize = 'var(--f--1)';
        list.appendChild(a);
      });
      bubble.appendChild(list);
    }
    log.appendChild(bubble);
    log.scrollTop = log.scrollHeight;
    return bubble;
  };

  const setChips = (chips: Array<{ label: string; intent?: string; query?: string }>): void => {
    chipsBox.textContent = '';
    chips.forEach((chip) => {
      const btn = el('button', 'chat-chip');
      btn.type = 'button';
      btn.textContent = chip.label;
      btn.addEventListener('click', () => {
        if (chip.intent) {
          const intent = kb?.intents.find((i) => i.id === chip.intent);
          if (intent) respondToIntent(intent);
          return;
        }
        send(chip.query ?? chip.label);
      });
      chipsBox.appendChild(btn);
    });
  };

  const resolveConfigAnswer = (intent: KbIntent): string => {
    if (intent.id === 'contact') return contactAnswer;
    if (intent.id === 'hours-location') return locationAnswer;
    return intent.answer ?? '';
  };

  /**
   * Lead handoff: the form opens with the topic already in it, so the visitor
   * does not have to restate the question they just asked. The parameter is a
   * fixed topic id from the knowledge base, never anything the visitor typed.
   */
  const enquiryHref = (topic: string): string => `/contact/?topic=${encodeURIComponent(topic)}`;

  const withTopics = (intent: KbIntent): Array<{ label: string; href: string }> => {
    const links = (intent.links ?? []).map((link) =>
      link.href === '/contact/' || link.href === '/contact/?topic=' ? { ...link, href: enquiryHref(intent.id) } : link,
    );
    if (!links.some((link) => link.href.startsWith('/contact/'))) {
      links.push({ label: intent.id === 'human-handoff' ? 'Talk to the team' : 'Start an enquiry', href: enquiryHref(intent.id) });
    }
    return links;
  };

  const respondToIntent = (intent: KbIntent): void => {
    addMessage(intent.configDriven ? resolveConfigAnswer(intent) : intent.answer ?? '', 'bot', withTopics(intent));
    setChips(intent.chips.length ? intent.chips : [{ label: 'How do I start?', query: 'how do I start' }]);
  };

  const respondTo = (query: string): void => {
    if (!matcher || !kb) return;
    addMessage(query, 'user');
    const typing = el('div', 'chat-msg chat-msg--bot');
    typing.innerHTML = '<span class="chat-typing" aria-label="Thinking"><i></i><i></i><i></i></span>';
    log.appendChild(typing);
    log.scrollTop = log.scrollHeight;

    window.setTimeout(() => {
      typing.remove();
      const result = matcher!.match(query);
      if (result.intent) {
        respondToIntent(result.intent);
      } else {
        addMessage(kb!.fallback.answer, 'bot', [
          { label: 'Start an enquiry', href: enquiryHref('out-of-scope') },
          { label: 'Services', href: '/services/' },
        ]);
        setChips(
          kb!.fallback.chips.map((c) => ({ label: c.label, intent: c.intent })),
        );
        void logUnmatched(query);
      }
    }, 340);
  };

  const send = (text: string): void => {
    const trimmed = text.trim();
    if (!trimmed) return;
    respondTo(trimmed);
    input.value = '';
  };

  const logUnmatched = async (query: string): Promise<void> => {
    // Only the normalised query is stored — no personal data, per the brief.
    try {
      const normalised = query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
      await fetch('/api/chat-log.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: normalised }),
        keepalive: true,
      });
    } catch {
      /* logging is best-effort and must never break the chat */
    }
  };

  const start = async (): Promise<void> => {
    if (started) return;
    started = true;
    const [{ createMatcher }, kbModule] = await Promise.all([
      import('../lib/chatbot-matcher'),
      import('../data/chatbot-kb.json'),
    ]);
    kb = (kbModule.default ?? kbModule) as unknown as Kb;
    matcher = createMatcher(kb);

    const config = readChatConfig();
    const channels = config.channels;
    contactAnswer =
      channels.length > 0
        ? `You can reach the studio by ${channels
            .map((c) => (c.kind === 'email' ? `email at ${c.label}` : c.kind === 'phone' ? `phone on ${c.label}` : 'WhatsApp'))
            .join(', ')}. The enquiry form reaches the same team and records your preferred contact method.`
        : 'Direct phone, WhatsApp and email details are being confirmed, so the enquiry form is the reliable route right now — it reaches the team directly and you can state how you would like to be contacted.';

    const cityOk = config.city !== null;
    const hoursOk = config.hours !== null;
    if (cityOk || hoursOk) {
      const bits: string[] = [];
      if (cityOk) bits.push(`We are based in ${config.city}`);
      if (hoursOk) bits.push(`Studio hours are ${config.hours}`);
      locationAnswer = `${bits.join('. ')}. Please use the enquiry form and the team will confirm availability and service coverage for your location.`;
    } else {
      locationAnswer =
        'Our office location and business hours are being confirmed, so I cannot state them as fact. Please use the enquiry form and the team will confirm both, along with service coverage for your area.';
    }

    addMessage(
      'Welcome to ARCHGRID STUDIO. I can explain our services, the delivery process, quotations and documentation, or help you start an enquiry.',
      'bot',
    );
    setChips([
      { label: 'What services do you offer?', query: 'what services do you offer' },
      { label: 'How does the process work?', query: 'how does the process work' },
      { label: 'How do I start?', query: 'how do I start' },
      { label: 'Talk to the team', query: 'talk to the team' },
    ]);
    void CONSENT_MSG;
  };

  const open = (): void => {
    lastFocus = document.activeElement as HTMLElement | null;
    panel.hidden = false;
    requestAnimationFrame(() => {
      panel.dataset.open = 'true';
    });
    launcher.setAttribute('aria-expanded', 'true');
    document.documentElement.dataset.chatState = 'open';
    void start();
    window.setTimeout(() => input.focus(), 180);
  };

  const close = (): void => {
    panel.dataset.open = 'false';
    launcher.setAttribute('aria-expanded', 'false');
    document.documentElement.dataset.chatState = 'closed';
    window.setTimeout(() => {
      panel.hidden = true;
    }, 240);
    lastFocus?.focus();
  };

  launcher.addEventListener('click', () => {
    if (panel.dataset.open === 'true') close();
    else open();
  });
  shell.querySelector('[data-chat-close]')?.addEventListener('click', close);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.dataset.open === 'true') close();
    if (event.key === 'Tab' && panel.dataset.open === 'true') {
      const focusables = [...panel.querySelectorAll<HTMLElement>('button, a[href], input')];
      if (!focusables.length) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    send(input.value);
  });

  // Remembers open/closed for the session.
  if (sessionStorage.getItem('archgrid:chat-open') === 'true') {
    window.setTimeout(open, 400);
  }
  panel.addEventListener('transitionend', () => {
    if (panel.dataset.open === 'true') sessionStorage.setItem('archgrid:chat-open', 'true');
  });

  // Lazy warm-up: preload the KB when the browser is idle, without opening.
  const warm = (): void => {
    void start();
  };
  const idle = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  };
  if (typeof idle.requestIdleCallback === 'function') {
    idle.requestIdleCallback(warm, { timeout: 6000 });
  } else {
    window.setTimeout(warm, 5000);
  }
}
