// The terminal dock, beside the map on a wide screen and under it on a narrow one: one tab per helper started from the village.
// Output comes in through an event stream, keystrokes go out as small POSTs.
import type { StartTerminalRequest, StartTerminalResponse, TerminalInfo } from '../contract/index.js';
import { api } from './api.js';
import { ask, type ToastKind } from './toast.js';
import { byId } from './dom.js';
import { withIcon } from './icons.js';
import { withoutReports } from './terminal-reports.js';
import { theme } from './theme.js';

/** The terminal's colours: dark wood in the village, the station's indigo in space. */
const TERM_COLORS =
    theme === 'space'
        ? { background: '#0f0d24', foreground: '#ece8ff', cursor: '#5fe0d0', selectionBackground: '#3c3470' }
        : { background: '#17140f', foreground: '#efe6d6', cursor: '#f0c040', selectionBackground: '#5a4a30' };

export interface Dock {
    /** Starts a helper and shows its terminal, unless it has to wait in line. */
    start(body: StartTerminalRequest): Promise<StartTerminalResponse>;
    resume(key: string | null, sessionId: string, prompt?: string): Promise<StartTerminalResponse>;
    /** Ends a helper's terminal without asking: you already said so. */
    end(id: string): Promise<void>;
    /** Shows a terminal the server started or used, adding its tab when it is new. */
    adopt(info: TerminalInfo): TerminalInfo;
    show(id: string): void;
    /** Tabs for the helpers that were running when the page loaded. */
    restore(): Promise<void>;
    /** Running terminals for a work item. */
    forKey(key: string): TerminalInfo[];
    /** Running terminals for a private project. */
    forProject(id: string): TerminalInfo[];
    /** All running terminals, to find the one a helper runs in. */
    live(): TerminalInfo[];
}

interface View {
    info: TerminalInfo;
    el: HTMLElement;
    term: XTerminal;
    fit: XFitAddon;
    stream: EventSource;
}

function decode(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

export function createDock({ toast, onChange }: { toast(message: string, kind?: ToastKind): void; onChange(): void }): Dock {
    const dock = byId('dock');
    const tabs = byId('termTabs');
    const host = byId('termHost');
    const toggle = byId('dockToggle');
    const views = new Map<string, View>();
    let active: string | null = null;

    const alive = (): View[] => [...views.values()].filter(v => v.info.alive);

    function syncToggle(): void {
        toggle.hidden = views.size === 0;
        withIcon(toggle, 'terminal', dock.hidden ? `Terminals (${alive().length})` : 'Hide terminals');
        toggle.setAttribute('aria-expanded', String(!dock.hidden));
    }

    function fit(view: View): void {
        try {
            view.fit.fit();
            api.resizeTerminal(view.info.id, { cols: view.term.cols, rows: view.term.rows }).catch(() => {});
        } catch {
            // Not visible yet; the next show() fits it.
        }
    }

    function ensure(info: TerminalInfo): View | null {
        const existing = views.get(info.id);
        if (existing) return existing;
        if (!window.Terminal || !window.FitAddon) {
            toast('The terminal could not load (xterm.js comes from cdn.jsdelivr.net).');
            return null;
        }
        const el = document.createElement('div');
        el.className = 'term-view';
        el.hidden = true;
        host.appendChild(el);
        const term = new window.Terminal({
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13,
            cursorBlink: true,
            scrollback: 5000,
            theme: TERM_COLORS,
        });
        const fitAddon = new window.FitAddon.FitAddon();
        term.loadAddon(fitAddon);
        term.open(el);

        const view: View = { info: { ...info }, el, term, fit: fitAddon, stream: api.terminalStream(info.id) };
        let pending = '';
        let timer: ReturnType<typeof setTimeout> | null = null;
        // While the recent output is replayed (on opening, and after a reconnect), the terminal's answers
        // to questions in it are left out: they would reach the helper as typed text.
        let replaying = true;
        view.stream.addEventListener('open', () => (replaying = true));
        view.stream.addEventListener('live', () => term.write('', () => (replaying = false)));
        term.onData(raw => {
            const data = replaying ? withoutReports(raw) : raw;
            if (!data) return;
            pending += data;
            if (timer) return;
            timer = setTimeout(() => {
                const chunk = pending;
                pending = '';
                timer = null;
                api.terminalInput(info.id, { data: chunk }).catch((err: Error) => toast(err.message, 'error'));
            }, 12);
        });
        view.stream.onmessage = e => term.write(decode(e.data as string));
        view.stream.addEventListener('exit', () => {
            view.info.alive = false;
            term.write('\r\n\x1b[2m[This helper session has ended.]\x1b[0m\r\n');
            view.stream.close();
            renderTabs();
            onChange();
        });
        views.set(info.id, view);
        return view;
    }

    function renderTabs(): void {
        tabs.innerHTML = '';
        for (const view of views.values()) {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = `tab${view.info.id === active ? ' on' : ''}${view.info.alive ? '' : ' ended'}`;
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-selected', String(view.info.id === active));
            tab.textContent = view.info.title;
            tab.addEventListener('click', () => show(view.info.id));
            const close = document.createElement('span');
            close.className = 'x';
            close.textContent = '×';
            close.title = view.info.alive ? 'End this helper session' : 'Close this tab';
            close.addEventListener('click', e => {
                e.stopPropagation();
                void remove(view.info.id);
            });
            tab.appendChild(close);
            tabs.appendChild(tab);
        }
        syncToggle();
    }

    function show(id: string): void {
        const view = views.get(id);
        if (!view) return;
        dock.hidden = false;
        for (const other of views.values()) other.el.hidden = other !== view;
        active = id;
        renderTabs();
        requestAnimationFrame(() => {
            fit(view);
            view.term.focus();
        });
        // Beside the map the terminals and the map are as high as the window: show both whole.
        const card = dock.parentElement;
        const beside = card !== null && getComputedStyle(card).display === 'grid';
        (beside ? card : dock).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    async function remove(id: string, confirm = true): Promise<void> {
        const view = views.get(id);
        if (!view) return;
        if (
            confirm &&
            view.info.alive &&
            !(await ask(`End the helper session for ${view.info.title}? You can pick it up again later with claude --resume.`, {
                yes: 'End session',
            }))
        )
            return;
        await api.closeTerminal(id).catch(() => {});
        view.stream.close();
        view.term.dispose();
        view.el.remove();
        views.delete(id);
        if (active === id) {
            active = null;
            const next = [...views.keys()].pop();
            if (next) show(next);
            else dock.hidden = true;
        }
        renderTabs();
        onChange();
    }

    function adopt(info: TerminalInfo): TerminalInfo {
        const view = ensure(info);
        if (view) show(info.id);
        onChange();
        return info;
    }

    const open = async (body: StartTerminalRequest): Promise<StartTerminalResponse> => {
        const result = await api.startTerminal(body);
        if ('terminal' in result) adopt(result.terminal);
        return result;
    };

    toggle.addEventListener('click', () => {
        if (dock.hidden) {
            const target = active || alive()[0]?.info.id || [...views.keys()][0];
            if (target) show(target);
        } else {
            dock.hidden = true;
            syncToggle();
        }
    });
    // The terminal follows the size of its box: the window, and the column it gets beside the map.
    new ResizeObserver(() => {
        const view = active ? views.get(active) : undefined;
        if (view && !dock.hidden) fit(view);
    }).observe(host);

    return {
        start: open,
        resume: (key, sessionId, prompt) => open({ key, resume: sessionId, ...(prompt ? { prompt } : {}) }),
        end: id => remove(id, false),
        adopt,
        show,
        async restore() {
            try {
                const { terminals } = await api.terminals();
                terminals.forEach(ensure);
                renderTabs();
            } catch {
                // The server is starting; nothing to restore.
            }
        },
        forKey: key =>
            alive()
                .filter(v => v.info.key === key && !v.info.project)
                .map(v => v.info),
        forProject: id =>
            alive()
                .filter(v => v.info.project === id)
                .map(v => v.info),
        live: () => alive().map(v => v.info),
    };
}
