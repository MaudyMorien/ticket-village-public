// Short messages as little wooden signs in the middle of the page, a question with two buttons instead of the
// browser's confirm(), and copying to the clipboard with a message.
//
// The browser's own confirm() stops all scripts while it is open, the music too; a question here does not.
import { icon, type IconName } from './icons.js';

/** What a message is: news, something that went well, or something that went wrong. */
export type ToastKind = 'info' | 'ok' | 'error';

const ICONS: Record<ToastKind, IconName> = { info: 'letter', ok: 'check', error: 'warning' };
/** How long a message stays, longer for an error. A question stays until it is answered. */
const STAYS: Record<ToastKind, number> = { info: 5000, ok: 4000, error: 9000 };
/** More than this many at once and the oldest goes. */
const MOST = 4;

/** A message that starts with "Could not" is an error, unless the caller says otherwise. */
const kindOf = (message: string): ToastKind => (/^(could not|couldn't|can't|cannot)\b/i.test(message) ? 'error' : 'info');

/**
 * Where the signs go. An open modal dialog covers the page and makes the rest of it inert, so while one is
 * open the signs move inside it, and back when it closes: a question from the details must be seen and answered.
 */
function stack(): HTMLElement | null {
    const host = document.getElementById('toasts');
    if (!host) return null;
    const modal = document.querySelector<HTMLDialogElement>('dialog[open]:modal');
    if (modal && host.parentElement !== modal) {
        const home = host.parentElement;
        modal.append(host);
        modal.addEventListener('close', () => home?.append(host), { once: true });
    }
    return host;
}

/** A sign with an icon, the text and a close button; it goes by itself after `stays` milliseconds, unless null. */
function sign(kind: ToastKind | 'ask', message: string, stays: number | null, onClose?: () => void): HTMLElement | null {
    const host = stack();
    if (!host) return null;
    while (host.children.length >= MOST) (host.firstElementChild as HTMLElement & { close?: () => void }).close?.();
    const el = document.createElement('div') as HTMLDivElement & { close?: () => void };
    el.className = `toast toast-${kind}`;
    el.setAttribute('role', kind === 'error' || kind === 'ask' ? 'alert' : 'status');
    el.innerHTML = `<span class="toast-icon">${icon(kind === 'ask' ? 'bell' : ICONS[kind], 18)}</span><p class="toast-text"></p><button class="toast-close" type="button" aria-label="Close">×</button>`;
    (el.querySelector('.toast-text') as HTMLElement).textContent = message;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const close = (): void => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        onClose?.();
        el.classList.add('leaving');
        const gone = (): void => el.remove();
        el.addEventListener('animationend', gone, { once: true });
        // Without animation (reduced motion) there is no animationend.
        setTimeout(gone, 400);
    };
    el.close = close;
    const wait = (): void => {
        if (stays !== null) timer = setTimeout(close, stays);
    };
    // Reading it keeps it: the timer stops while the mouse is on it.
    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', () => {
        clearTimeout(timer);
        wait();
    });
    (el.querySelector('.toast-close') as HTMLButtonElement).addEventListener('click', close);
    host.append(el);
    wait();
    return el;
}

export function toast(message: string, kind: ToastKind = kindOf(message)): void {
    if (message) sign(kind, message, STAYS[kind]);
}

/**
 * Asks a question with two buttons, in place of the browser's confirm(); true for yes. Closing it, or Escape,
 * is no. Only one question at a time: a new one answers the old one with no.
 */
let asking: ((answer: boolean) => void) | null = null;
export function ask(question: string, { yes, no = 'Cancel' }: { yes: string; no?: string }): Promise<boolean> {
    asking?.(false);
    return new Promise(resolve => {
        let answered = false;
        const answer = (value: boolean): void => {
            if (answered) return;
            answered = true;
            asking = null;
            document.removeEventListener('keydown', onKey, true);
            el?.close?.();
            resolve(value);
        };
        const onKey = (e: KeyboardEvent): void => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                answer(false);
            }
        };
        const el = sign('ask', question, null, () => answer(false)) as (HTMLElement & { close?: () => void }) | null;
        if (!el) return resolve(false);
        asking = answer;
        const buttons = document.createElement('div');
        buttons.className = 'toast-actions';
        const yesBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'btn primary', textContent: yes });
        const noBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: no });
        yesBtn.addEventListener('click', () => answer(true));
        noBtn.addEventListener('click', () => answer(false));
        buttons.append(noBtn, yesBtn);
        el.append(buttons);
        document.addEventListener('keydown', onKey, true);
        noBtn.focus();
    });
}

export function copy(text: string, label: string): void {
    const fail = (): void => toast(`Couldn't copy. Here it is: ${text}`);
    try {
        navigator.clipboard.writeText(text).then(() => toast(`${label} copied.`, 'ok'), fail);
    } catch {
        fail();
    }
}
