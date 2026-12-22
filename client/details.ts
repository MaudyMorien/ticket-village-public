// The details modal: what you clicked on the map, and its buttons.
import type {
    BookDayRequest,
    HelperPurpose,
    IssueTask,
    IssueType,
    MoveIssueRequest,
    SendTaskRequest,
    StartTerminalResponse,
} from '../contract/index.js';
import { api } from './api.js';
import type { Dock } from './dock.js';
import { byId } from './dom.js';
import { type Cue, sound } from './sound.js';
import type { Animal, House, ProjectHouse } from './layout.js';
import { issueKeyIn, labPrompt } from './lab.js';
import { sweepOrder, sweepRows } from './sweep.js';
import type { BoardItem } from './overview.js';
import {
    bookPanel,
    boothPanel,
    decorationPanel,
    libraryPanel,
    generatorPanel,
    labPanel,
    type LabTest,
    museumPanel,
    flatPanel,
    barnPanel,
    crystalPanel,
    helperPanel,
    issuePanel,
    sitePanel,
    type LinkChoices,
    lineReason,
    PROJECT_VALUE,
    prPanel,
    projectPanel,
    setupPanel,
    standupPanel,
    timesheetPanel,
    boardPanel,
    sweeperPanel,
    type Description,
    fromLibrary,
    mentionsOf,
} from './panel.js';
import {
    allPrs,
    changed,
    helpersFor,
    helpersForPr,
    loadSessions,
    loadBook,
    loadShelves,
    loadStandup,
    loadTimesheet,
    mondayOf,
    markMailRead,
    myIssues,
    myProjects,
    mayorBoard,
    prefs,
    setBundles,
    showBundle,
    type Selectable,
    select,
    selected,
    st,
    standupOpened,
    unreadMail,
} from './state.js';
import { ask, copy, toast } from './toast.js';

// The prompt you paste into a new Claude session to send a helper to a house.
const HELPER_PROMPT = (key: string): string => `Pak ${key} op`;
const REVIEW_PROMPT = (pr: Animal): string => `Review ${pr.url}`;
// Actions that open a helper terminal close the modal, so the terminal is in view.
const TERMINAL_ACTIONS = [
    'open-term',
    'task',
    'grab',
    'lab-start',
    'draft-issue',
    'foreman',
    'overview',
    'site-foreman',
    'site-resume',
    'topic-start',
    'topic-resume',
    'pr-task',
    'project-task',
    'resume-helper',
    'mayor-act',
];

export interface Details {
    /** Selects a thing and shows its details. */
    open(obj: Selectable): void;
    isOpen(): boolean;
    render(): void;
    /** A source the village cannot read: shows what it said, and offers a helper to find out why (ADR 0059). */
    trouble(source: string, error: string): Promise<void>;
    /** Asks the foreman of a bundle, or starts him (ADR 0066). */
    bundleForeman(name: string, keys: string[], button: HTMLButtonElement): void;
    /** Continues an ended helper in a village terminal. */
    continueHelper(id: string, at: string, button: HTMLButtonElement): void;
    /** Shows a helper's terminal. */
    showTerminal(id: string): void;
}

/** Fills {key}, {url}, ... in a prompt from tasks.json. */
const fill = (template: string, values: Record<string, string | number>): string =>
    template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));

/** The sound of opening something on the map: an animal chirps, the library rustles, the museum sparkles. */
const OPEN_CUE: Partial<Record<Selectable['kind'], Cue>> = {
    pr: 'pet',
    library: 'page',
    museum: 'crystal',
    tower: 'ding',
    mayor: 'ding',
    generator: 'hum',
    sweeper: 'click',
    lab: 'hum',
};

interface TaskRequest {
    key: string | null;
    /** A private project, with its name for the messages. */
    project?: { id: string; name: string };
    prompt: string;
    /** How the toast names the task. */
    label: string;
    title?: string;
    forceNew?: boolean;
    /** The pull request it is about: a helper already on it gets the task. */
    pr?: { repo: string; num: number };
    /** What a new helper is for, such as testing from the laboratory. */
    purpose?: HelperPurpose | null;
    /** The bundle the helper is the foreman of (ADR 0066). */
    bundle?: string;
    /** A session about a topic, at the library (ADR 0071). */
    library?: boolean;
    /** A question looked into from the laboratory (ADR 0077). */
    lab?: boolean;
    /** The label group the helper is the foreman of (ADR 0073). */
    labelGroup?: string;
}

/** What the details need from the page: a wake-up wants the generator read more often. */
export interface DetailsDeps {
    generatorBusy(): void;
    /** The sweeper set off: read him more often until he is done. */
    sweeperBusy(): void;
    /** Shows something on the map and opens it. */
    focus(obj: Selectable): void;
    /** Something changed in Jira terms: read the world again. */
    worldChanged(): Promise<void>;
}

export function createDetails(dock: Dock, deps: DetailsDeps): Details {
    const panel = byId('panel');
    // Closing the modal (×, Esc or a click next to it) also clears the selection.
    const modal = byId<HTMLDialogElement>('modal');
    modal.addEventListener('close', () => {
        sound.cue('close');
        select(null);
    });
    modal.addEventListener('click', e => {
        if (e.target === modal) modal.close();
    });
    byId('modalClose').addEventListener('click', () => modal.close());

    let lastHtml = '';
    // Descriptions of issues, read once per key while the page is open (ADR 0069).
    const descriptions = new Map<string, Description>();
    function descriptionOf(key: string): Description {
        const known = descriptions.get(key);
        if (known) return known;
        descriptions.set(key, { state: 'loading' });
        api.description(key)
            .then(
                ({ text }) => descriptions.set(key, { state: 'read', text }),
                (err: unknown) => {
                    descriptions.set(key, { state: 'failed', error: err instanceof Error ? err.message : String(err) });
                    // Try again the next time the house opens.
                    setTimeout(() => descriptions.delete(key), 30_000);
                },
            )
            .finally(() => {
                const sel = selected();
                if (sel?.kind === 'issue' && sel.key === key) render();
            });
        return { state: 'loading' };
    }
    // The letters that were new when you opened a house; they stay marked while it is open.
    let freshMail: { key: string; ids: string[] } | null = null;
    function render(): void {
        const sel = selected();
        if (modal.open && !sel) modal.close();
        const lay = st.lay;
        const ctx = { people: lay?.people ?? {}, site: st.world?.jira.site ?? null, tasks: st.tasks, worktree: st.worktree };
        const choices: LinkChoices = { issues: myIssues(), projects: myProjects() };
        let html: string;
        if (!sel) html = setupPanel(st.world);
        else if (sel.kind === 'issue')
            html = issuePanel(sel, {
                ...ctx,
                choices,
                helpers: helpersFor(sel),
                terminals: dock.forKey(sel.key),
                liveTerminals: dock.live(),
                history: st.history.filter(h => h.key === sel.key && !h.project),
                prs: lay?.housePrs.filter(p => p.house === sel) ?? [],
                freshMail: freshMail?.key === sel.key ? freshMail.ids : [],
                queued: st.queued.filter(q => q.key === sel.key && !q.project),
                bundles: st.bundles,
                description: descriptionOf(sel.key),
                libraryAsks: [...st.sessions, ...st.history].filter(s => fromLibrary(s) && mentionsOf(s).includes(sel.key)),
            });
        else if (sel.kind === 'project')
            html = projectPanel(sel, {
                ...ctx,
                choices,
                helpers: helpersFor(sel),
                terminals: dock.forProject(sel.id),
                liveTerminals: dock.live(),
                history: st.history.filter(h => h.project === sel.id),
                prs: lay?.housePrs.filter(p => p.house === sel) ?? [],
                queued: st.queued.filter(q => q.project === sel.id),
            });
        else if (sel.kind === 'pr') html = prPanel(sel, { ...ctx, helpers: helpersForPr(sel), liveTerminals: dock.live(), choices });
        else if (sel.kind === 'decoration') {
            const total = (lay?.decorations.length ?? 0) + (lay?.hiddenDecorations ?? 0);
            html = decorationPanel(
                sel,
                total,
                (lay?.hiddenDecorations ?? 0) + (lay?.decorations.indexOf(sel) ?? 0) + 1,
                lay?.season ?? 'season',
                lay?.storedDecorations ?? 0,
            );
        } else if (sel.kind === 'booth' && lay?.acc) html = boothPanel(sel, lay.acc, lay.accApps);
        else if (sel.kind === 'booth') html = setupPanel(st.world);
        else if (sel.kind === 'library')
            html = st.book
                ? bookPanel(st.book, helperChoices())
                : libraryPanel(
                      st.shelves,
                      st.libraryError,
                      helperChoices(),
                      st.tasks?.library?.label ?? null,
                      st.tasks?.topic
                          ? {
                                label: st.tasks.topic.label,
                                running: st.sessions.filter(fromLibrary),
                                ended: st.history.filter(fromLibrary).slice(0, 10),
                            }
                          : null,
                  );
        else if (sel.kind === 'museum') {
            const crystal = st.crystal === null ? null : [...sel.crystals, sel.growing].find(c => c.start === st.crystal);
            html = crystal ? crystalPanel(crystal, crystal === sel.growing) : museumPanel(sel);
        } else if (sel.kind === 'sweeper') html = st.sweeper ? sweeperPanel(st.sweeper, st.sweepTicked) : '';
        else if (sel.kind === 'generator') html = st.generator ? generatorPanel(st.generator) : setupPanel(st.world);
        else if (sel.kind === 'barn') html = barnPanel(sel, st.world?.sprint?.name ?? null);
        else if (sel.kind === 'site')
            html = sitePanel(sel, st.world?.issues ?? [], new Set(lay?.houses.map(h => h.key) ?? []), {
                task: st.tasks?.bundle?.label ?? null,
                running: st.sessions,
                history: st.history,
            });
        else if (sel.kind === 'flat' && sel.label) {
            const label = sel.label;
            const mine = (s: { labelGroup?: string | null }) => s.labelGroup?.toLowerCase() === label.toLowerCase();
            html = flatPanel(
                sel,
                ctx.people,
                ctx.site,
                new Set(lay?.houses.map(h => h.key) ?? []),
                {
                    order: st.tasks?.label?.label ?? null,
                    overview: null,
                    helpers: [...st.helpers.values()].filter(h => mine(h.session)),
                    terminals: [],
                    liveTerminals: dock.live(),
                    last: st.history.find(mine) ?? null,
                },
                (st.world?.labelGroups?.find(g => g.label === label)?.order.length ?? 0) > 0,
            );
        } else if (sel.kind === 'flat')
            html = flatPanel(sel, ctx.people, ctx.site, new Set(lay?.houses.map(h => h.key) ?? []), {
                order: st.tasks?.epic?.label ?? null,
                overview: st.tasks?.overview?.label ?? null,
                helpers: [...st.helpers.values()].filter(h => h.session.key === sel.key && !h.session.project),
                terminals: dock.forKey(sel.key),
                liveTerminals: dock.live(),
                last: st.history.find(h => h.key === sel.key && !h.project) ?? null,
            });
        else if (sel.kind === 'tower')
            html = standupPanel(
                st.standup,
                st.standupError,
                st.world?.standupTime ?? null,
                st.towerTab,
                st.towerTab === 'hours'
                    ? timesheetPanel(st.timesheet, st.timesheetError, st.timesheetFrom, ctx.site, st.timesheetSaid)
                    : '',
            );
        else if (sel.kind === 'mayor') html = boardPanel(mayorBoard(), Boolean(st.tasks?.draft));
        else if (sel.kind === 'lab') html = labPanel(Boolean(st.tasks?.lab), st.worktree, labTests(), Boolean(st.tasks?.question));
        else html = helperPanel(sel, choices, dock.live());
        if (html !== lastHtml) {
            const kept = typedFields();
            panel.innerHTML = html;
            lastHtml = html;
            restoreFields(kept);
        }
    }

    /** What was typed in the fields of the panel, and where the cursor was: a new render must not throw it away. */
    function typedFields(): { values: Map<string, string>; focus: { id: string; start: number | null; end: number | null } | null } {
        const values = new Map<string, string>();
        for (const field of panel.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
            'input[id]:not([type=checkbox]), textarea[id], select[id]',
        ))
            values.set(field.id, field.value);
        const active = document.activeElement;
        const focus =
            (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) && active.id && panel.contains(active)
                ? { id: active.id, start: active.selectionStart, end: active.selectionEnd }
                : null;
        return { values, focus };
    }

    function restoreFields({ values, focus }: ReturnType<typeof typedFields>): void {
        for (const [id, value] of values) {
            const field = panel.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`#${CSS.escape(id)}`);
            if (field && value) field.value = value;
        }
        const field = focus ? panel.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${CSS.escape(focus.id)}`) : null;
        if (field && focus) {
            field.focus();
            if (focus.start !== null) field.setSelectionRange(focus.start, focus.end);
        }
    }

    /** One of your houses to its next stage in Jira, after you say yes (ADR 0046). */
    async function moveHouse(b: HTMLButtonElement, house: House, to: MoveIssueRequest['to'], label: string): Promise<void> {
        if (!(await ask(`${label.trim()}: ${house.key} in Jira?`, { yes: label.trim() }))) return;
        b.disabled = true;
        try {
            await api.moveIssue(house.key, to);
            toast(`${house.key} moved on in Jira.`, 'ok');
            await deps.worldChanged();
        } catch (err) {
            b.disabled = false;
            toast(`Could not move ${house.key}: ${(err as Error).message}`, 'error');
        }
    }

    /** The tests that run: helpers from the laboratory whose terminal is still open, newest first. */
    function labTests(): LabTest[] {
        const helpers = [...st.helpers.values()];
        return dock
            .live()
            .filter(t => t.alive && (t.purpose === 'test' || t.purpose === 'research'))
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(t => ({
                id: t.id,
                key: t.key ?? t.title,
                research: t.purpose === 'research',
                since: t.createdAt,
                state: helpers.find(h => h.session.terminalId === t.id)?.session.state ?? null,
            }));
    }

    /** The laboratory sends a new helper to test the issue you gave (ADR 0047). */
    function startTest(b: HTMLButtonElement): void {
        const task = st.tasks?.lab;
        const field = byId<HTMLInputElement>('labIssue');
        const key = issueKeyIn(field.value);
        const note = byId<HTMLTextAreaElement>('labNote');
        if (!task) return;
        if (!key) {
            const ask = st.tasks?.question;
            const question = note.value.trim();
            if (field.value.trim() || !ask || !question) {
                toast(ask ? 'Give an issue link or key, like CAM-1234, or only a question.' : 'Give an issue link or key, like CAM-1234.');
                (ask && !field.value.trim() ? note : field).focus();
                return;
            }
            // A question without an issue: a new helper looks into it and stays at the laboratory (ADR 0077).
            const short = question.length > 30 ? `${question.slice(0, 30)}…` : question;
            sendTask(b, {
                key: null,
                lab: true,
                forceNew: true,
                title: short,
                prompt: fill(ask.prompt, { question }),
                label: `a look into "${short}"`,
                purpose: 'research',
            });
            note.value = '';
            return;
        }
        const title = st.lay?.houses.find(h => h.key === key)?.title ?? '';
        sendTask(b, {
            key,
            title,
            prompt: labPrompt(task.prompt, key, title, note.value),
            label: task.label.toLowerCase(),
            forceNew: true,
            purpose: 'test',
        });
        field.value = '';
        note.value = '';
    }

    /** A new helper writes the issue out from what you typed, and makes it once you agree (ADR 0048). */
    function draftIssue(b: HTMLButtonElement): void {
        const task = st.tasks?.draft;
        const type = byId<HTMLSelectElement>('newIssueType');
        const title = byId<HTMLInputElement>('newIssueTitle');
        const text = byId<HTMLTextAreaElement>('newIssueText');
        if (!task) return;
        if (!title.value.trim() && !text.value.trim()) {
            toast('Say in a few words what the issue is about.');
            title.focus();
            return;
        }
        const prompt = fill(task.prompt, {
            type: type.selectedOptions[0]?.text ?? type.value,
            title: title.value.trim() || '(none yet)',
            description: text.value.trim() || '(none yet)',
        });
        sendTask(b, { key: null, title: 'New issue', prompt, label: task.label.toLowerCase(), forceNew: true });
        title.value = '';
        text.value = '';
    }

    /** The mayor puts up a new issue (ADR 0045), then shows its house once the village has it. */
    async function newIssue(b: HTMLButtonElement): Promise<void> {
        const type = byId<HTMLSelectElement>('newIssueType');
        const title = byId<HTMLInputElement>('newIssueTitle');
        const text = byId<HTMLTextAreaElement>('newIssueText');
        if (!title.value.trim()) {
            toast('Give the new issue a title.');
            title.focus();
            return;
        }
        b.disabled = true;
        try {
            const { key } = await api.createIssue({ type: type.value as IssueType, title: title.value, description: text.value });
            title.value = '';
            text.value = '';
            toast(`${key} is up for grabs.`, 'ok');
            await deps.worldChanged();
            const house = st.lay?.houses.find(h => h.key === key);
            if (house) deps.focus(house);
        } catch (err) {
            toast(`Could not make the issue: ${(err as Error).message}`, 'error');
        } finally {
            b.disabled = false;
        }
    }

    /** After "Continue last helper": back in a terminal, or in line. */
    function resumed(result: StartTerminalResponse, at: string): void {
        if ('terminal' in result) {
            toast(`The last helper for ${at} is back. Continue in its terminal.`);
            return;
        }
        toast(`The last helper for ${at} waits in line: ${lineReason(result.queued, st.room)}. It starts by itself when there is room.`);
        void loadSessions().then(changed);
    }

    async function cancelQueued(id: string): Promise<void> {
        try {
            await api.cancelQueued(id);
            toast('The helper no longer waits in line.', 'ok');
        } catch (err) {
            toast(`Could not take it out of the line: ${(err as Error).message}`);
        }
        await loadSessions();
        changed();
    }

    /** The server routes a task to the helper that already knows the work item (see the task router). */
    async function routeTask({
        key,
        project,
        prompt,
        title,
        label,
        forceNew = false,
        pr,
        purpose = null,
        bundle,
        library = false,
        lab = false,
        labelGroup,
    }: TaskRequest): Promise<void> {
        const request: SendTaskRequest = {
            key,
            project: project?.id ?? null,
            pr,
            title,
            prompt,
            forceNew,
            worktree: st.worktree,
            purpose,
            bundle: bundle ?? null,
            library,
            lab,
            labelGroup: labelGroup ?? null,
        };
        const result = await api.sendTask(request);
        const at =
            project?.name ??
            (bundle ? `bundle ${bundle}` : labelGroup ? `label ${labelGroup}` : library ? 'the library' : lab ? 'the laboratory' : key);
        if (result.outcome === 'app') {
            const where =
                result.focused || !result.error ? 'runs in the Claude app' : `runs in the Claude app, which did not open (${result.error})`;
            try {
                await navigator.clipboard.writeText(prompt);
                toast(`The helper for ${at} ${where}. The instruction is copied: paste it there.`);
            } catch {
                toast(`The helper for ${at} ${where}. Tell it: ${prompt}`);
            }
            return;
        }
        if (result.outcome === 'queued') {
            await loadSessions();
            changed();
            toast(
                `The helper for ${at ?? label} waits in line: ${lineReason(result.queued, st.room)}. It starts by itself when there is room.`,
            );
            return;
        }
        dock.adopt(result.terminal);
        if (result.outcome === 'typed') toast(`Sent to the helper that is already at ${at}: ${label}.`);
        else if (result.outcome === 'resumed') toast(`The last helper for ${at} is back: ${label}.`);
        else toast(at ? `A new helper is on the way to ${at}: ${label}.` : `A new helper is on its way: ${label}.`);
    }

    /**
     * Replaces a helper whose backpack is heavy (ADR 0030, 0031). One in a village terminal writes its own handover
     * and the server starts the fresh helper with it, then ends the old terminal. One in the Claude app cannot
     * be typed into: a fresh helper starts here with its first message and last answer, and you close the old
     * session in the app.
     */
    async function freshHelper(b: HTMLButtonElement, sessionId: string): Promise<void> {
        const helper = [...st.helpers.values()].find(h => h.session.id === sessionId);
        if (!helper) return;
        const s = helper.session;
        const project = s.project ? myProjects().find(p => p.id === s.project) : undefined;
        const at = project?.name ?? s.key;
        if (!at) return;
        const own = s.terminalId ? dock.live().find(t => t.id === s.terminalId) : undefined;
        if (own) {
            if (
                !(await ask(`Let this helper write a handover, and a fresh helper take over ${at}? This one ends when it is done.`, {
                    yes: 'Hand over',
                }))
            )
                return;
            b.disabled = true;
            try {
                await api.handOver(s.id);
                toast('The helper writes its handover; a fresh one takes over when it is done.', 'ok');
                await loadSessions();
                changed();
            } catch (err) {
                b.disabled = false;
                toast(`Could not hand over: ${(err as Error).message}`);
            }
            return;
        }
        if (
            !(await ask(
                `Start a fresh helper for ${at}? It gets this helper's first message and last answer; close the old one in the Claude app.`,
                {
                    yes: 'Fresh helper',
                },
            ))
        )
            return;
        const prompt = [
            s.firstPrompt,
            'You take over from a previous helper on this, whose memory was full.',
            s.lastMessage ? `Its last answer was:\n\n${s.lastMessage}` : '',
            'Look at the current state of the branch and the work, and carry on from there.',
        ]
            .filter(Boolean)
            .join('\n\n');
        b.disabled = true;
        try {
            await routeTask({ key: project ? null : s.key, project, prompt, label: 'a fresh start', forceNew: true });
        } catch (err) {
            b.disabled = false;
            toast(`Could not start a fresh helper: ${(err as Error).message}`);
        }
    }

    function sendTask(button: HTMLButtonElement, task: TaskRequest): void {
        button.disabled = true;
        routeTask(task).catch((err: Error) => {
            button.disabled = false;
            toast(`Could not reach a helper: ${err.message}`);
        });
    }

    // Moves a helper to another issue or project (or to none); it wins over the branch, its messages and its folder from then on.
    async function relinkHelper(id: string, value: string): Promise<void> {
        const project = value.startsWith(PROJECT_VALUE) ? value.slice(PROJECT_VALUE.length) : null;
        const key = project ? null : value || null;
        try {
            await api.linkSession(id, { key, project });
            const name = project ? (myProjects().find(p => p.id === project)?.name ?? project) : key;
            toast(name ? `The helper now belongs to ${name}.` : 'The helper no longer belongs to an issue or project.', 'ok');
            await loadSessions();
            changed();
        } catch (err) {
            toast(`Could not move the helper: ${(err as Error).message}`);
        }
    }

    async function openSession(id: string, button: HTMLButtonElement): Promise<void> {
        button.disabled = true;
        try {
            const { ok, body } = await api.openSession(id);
            if (ok && body.focused) {
                const first = st.sessions.find(s => s.id === id)?.firstPrompt;
                toast(
                    first
                        ? `The Claude app is in front. Look for the session that started with "${first.slice(0, 60)}".`
                        : 'The Claude app is in front.',
                );
            } else if (ok) {
                toast('Opening the session in the Claude app.');
            } else if (body.command) {
                copy(body.command, `That didn't work (${body.error}). The command`);
            } else {
                toast(body.error || 'Could not open the session.', 'error');
            }
        } catch (err) {
            toast(`Could not open the session: ${(err as Error).message}`);
        } finally {
            button.disabled = false;
        }
    }

    /** You asked the tester, or take it back: shown at once, saved on the server (ADR 0036). */
    async function askTester(b: HTMLButtonElement, house: House, asked: boolean): Promise<void> {
        b.disabled = true;
        try {
            await api.askTester(house.key, asked);
            const at = asked ? new Date().toISOString() : null;
            house.testerAskedAt = at;
            house.pokeTester = false;
            const issue = st.world?.issues.find(i => i.key === house.key);
            if (issue) Object.assign(issue, { testerAskedAt: at, pokeTester: false });
            changed();
            void deps.worldChanged();
        } catch (err) {
            b.disabled = false;
            toast(`Could not save it: ${(err as Error).message}`, 'error');
        }
    }

    function issueAction(b: HTMLButtonElement, house: House): void {
        const act = b.dataset.act;
        if (act === 'tester-asked') void askTester(b, house, b.dataset.asked === '1');
        if (act === 'copy-key') copy(house.key, house.key);
        if (act === 'copy-prompt')
            copy(fill(st.tasks?.issue[0]?.prompt || HELPER_PROMPT(house.key), { key: house.key, title: house.title }), 'Helper prompt');
        if (act === 'next-stage' && b.dataset.to) void moveHouse(b, house, b.dataset.to as MoveIssueRequest['to'], b.textContent ?? '');
        if (act === 'grab' && st.tasks?.grab) {
            const grab = st.tasks.grab;
            sendTask(b, {
                key: house.key,
                prompt: fill(grab.prompt, { key: house.key, title: house.title }),
                label: grab.label.toLowerCase(),
            });
        }
        if (act === 'task') {
            const task: IssueTask | undefined = st.tasks?.issue.find(t => t.id === b.dataset.task);
            if (!task) return;
            sendTask(b, {
                key: house.key,
                prompt: fill(task.prompt, { key: house.key, title: house.title }),
                label: task.label.toLowerCase(),
                forceNew: b.dataset.new === '1',
            });
        }
        if (act === 'resume-helper' && b.dataset.id) {
            b.disabled = true;
            dock.resume(house.key, b.dataset.id)
                .then(result => resumed(result, house.key))
                .catch((err: Error) => {
                    b.disabled = false;
                    toast(`Could not continue the helper: ${err.message}`);
                });
        }
    }

    function projectAction(b: HTMLButtonElement, project: ProjectHouse): void {
        const act = b.dataset.act;
        if (act === 'project-task') {
            const prompt = byId<HTMLTextAreaElement>('projectPrompt').value.trim();
            if (!prompt) {
                toast('Tell the helper what to do first.');
                return;
            }
            sendTask(b, {
                key: null,
                project: { id: project.id, name: project.name },
                prompt,
                label: prompt.length > 50 ? `${prompt.slice(0, 50)}…` : prompt,
                forceNew: b.dataset.new === '1',
            });
        }
        if (act === 'resume-helper' && b.dataset.id) {
            b.disabled = true;
            dock.resume(null, b.dataset.id)
                .then(result => resumed(result, project.name))
                .catch((err: Error) => {
                    b.disabled = false;
                    toast(`Could not continue the helper: ${err.message}`);
                });
        }
    }

    /** The helpers at work at a house or project: a book can only go to a helper the router can find. */
    function helperChoices(): { id: string; label: string }[] {
        return [...st.helpers.values()].flatMap(helper => {
            const home = helper.home;
            if (!home) return [];
            const where = home.kind === 'project' ? home.name : home.key;
            const first = helper.session.firstPrompt ? `: ${helper.session.firstPrompt.slice(0, 40)}` : '';
            return [{ id: helper.id, label: `${where}${first}` }];
        });
    }

    /** Wakes up the village, or restarts one environment; the generator is then read more often. */
    /**
     * Restarting a server takes the site down for a minute, so the first click only asks: the button turns
     * into "Yes, restart …" for a few seconds (ADR 0027).
     */
    async function powerServer(b: HTMLButtonElement, project: ProjectHouse): Promise<void> {
        const verb = b.dataset.state === 'STOPPED' ? 'start' : 'restart';
        if (b.dataset.armed !== '1') {
            const label = b.textContent;
            b.dataset.armed = '1';
            b.classList.add('primary');
            b.textContent = `Yes, ${verb} ${b.dataset.name ?? 'the server'}`;
            setTimeout(() => {
                if (!b.isConnected) return;
                b.dataset.armed = '';
                b.classList.remove('primary');
                b.textContent = label;
            }, 5000);
            return;
        }
        b.disabled = true;
        try {
            const done = await api.powerServer(project.id);
            toast(done.action === 'restart' ? `Restarting ${done.name}: the site is back in a minute or two.` : `Starting ${done.name}…`);
        } catch (err) {
            toast(`Could not ${verb} the server: ${(err as Error).message}`);
            b.disabled = false;
        }
    }

    /**
     * Sends the sweeper off with the ticked worktrees (ADR 0060). He sweeps in the background, so the details
     * close; the page reads him more often until he is done, and says what he did.
     */
    async function sweepAway(b: HTMLButtonElement): Promise<void> {
        const n = st.sweepTicked.size;
        if (!n) return;
        b.disabled = true;
        try {
            st.sweeper = await api.sweep(sweepOrder(st.sweepTicked));
            st.sweepTicked.clear();
            setTimeout(() => modal.close(), 0);
            toast(`The sweeper is on it: ${n} thing${n === 1 ? '' : 's'} to clear away.`);
            deps.sweeperBusy();
        } catch (err) {
            toast(`Could not sweep: ${(err as Error).message}`);
            b.disabled = false;
        }
        changed();
    }

    async function wake(name: string | null): Promise<void> {
        try {
            st.generator = await api.wake(name);
            deps.generatorBusy();
            toast(name ? `Restarting ${name}…` : 'Waking up the village…');
        } catch (err) {
            toast(`Could not wake the village: ${(err as Error).message}`);
        }
        changed();
    }

    function giveBook(b: HTMLButtonElement): void {
        const book = st.book;
        const helper = st.helpers.get(byId<HTMLSelectElement>('bookHelper').value);
        const home = helper?.home;
        if (!book || !home) return;
        const prompt = fill(st.tasks?.book?.prompt ?? 'Lees {path} en houd daar rekening mee in wat je doet.', { path: book.path });
        setTimeout(() => modal.close(), 0);
        sendTask(b, {
            key: home.kind === 'issue' ? home.key : null,
            ...(home.kind === 'project' ? { project: { id: home.id, name: home.name } } : {}),
            prompt,
            label: `read "${book.title}"`,
        });
    }

    /** Sends a helper at work to the library to find the notes that matter for its own work (ADR 0052). */
    function askLibrary(b: HTMLButtonElement): void {
        const helper = st.helpers.get(byId<HTMLSelectElement>('libraryHelper').value);
        const home = helper?.home;
        const prompt = st.tasks?.library?.prompt;
        if (!home || !prompt) return;
        setTimeout(() => modal.close(), 0);
        sendTask(b, {
            key: home.kind === 'issue' ? home.key : null,
            ...(home.kind === 'project' ? { project: { id: home.id, name: home.name } } : {}),
            prompt,
            label: 'look it up in the library',
        });
    }

    function prAction(b: HTMLButtonElement): void {
        prTask(b, b.dataset.repo, Number(b.dataset.num), b.dataset.task);
    }

    function prTask(b: HTMLButtonElement, repo: string | undefined, num: number, name: string | undefined): void {
        const pr = allPrs().find(p => p.repo === repo && p.num === num);
        const task = st.tasks?.pr[name as keyof NonNullable<typeof st.tasks>['pr']];
        if (!pr || !task) return;
        sendTask(b, {
            key: pr.key,
            pr: { repo: pr.repo, num: pr.num },
            title: `#${pr.num}`,
            prompt: fill(task.prompt, { key: pr.key || '', url: pr.url, num: pr.num, repo: pr.repo, title: pr.title }),
            label: task.label
                .replace(/^Send a helper to /, '')
                .replace(/ with a helper$/, '')
                .toLowerCase(),
        });
    }

    /** What the mayor does about a line on his board (ADR 0044): send a helper, open a terminal, or note the tester. */
    function mayorAct(b: HTMLButtonElement, item: BoardItem): void {
        const a = item.action;
        if (!a) return;
        if (a.kind === 'pr') prTask(b, a.repo, a.num, a.task);
        else if (a.kind === 'terminal') dock.show(a.id);
        else if (a.kind === 'stage') {
            const house = st.lay?.houses.find(h => h.key === a.key);
            if (house) void moveHouse(b, house, a.to, 'Move to Testing');
        } else if (a.kind === 'issue' || a.kind === 'tester') {
            const house = st.lay?.houses.find(h => h.key === a.key);
            if (!house) return;
            if (a.kind === 'tester') {
                void askTester(b, house, true);
                return;
            }
            const task = st.tasks?.issue.find(t => t.id === a.task);
            if (!task) {
                toast(`There is no task "${a.task}" in tasks.json.`);
                return;
            }
            sendTask(b, {
                key: house.key,
                prompt: fill(task.prompt, { key: house.key, title: house.title }),
                label: task.label.toLowerCase(),
            });
        }
    }

    /** Puts an issue in one of your bundles or takes it out (ADR 0064); a new bundle is shown on the map at once. */
    async function putInBundle(name: string, key: string, inside: boolean): Promise<void> {
        const isNew = !st.bundles.some(b => b.name.toLowerCase() === name.toLowerCase());
        try {
            const answer = await api.bundle({ name, key, in: inside });
            setBundles(answer.bundles, answer.finished);
            if (isNew && inside) showBundle(st.bundles.find(b => b.name.toLowerCase() === name.toLowerCase())?.name ?? null);
        } catch (err) {
            toast(`Could not change the bundle: ${(err as Error).message}`);
        }
        changed();
    }

    panel.addEventListener('change', e => {
        const target = e.target as HTMLInputElement | HTMLSelectElement;
        if (target.dataset.relink) {
            void relinkHelper(target.dataset.relink, target.value);
            return;
        }
        if (target instanceof HTMLInputElement && target.dataset.bundle !== undefined) {
            const sel = selected();
            if (sel?.kind === 'issue') void putInBundle(target.dataset.bundle, sel.key, target.checked);
            return;
        }
        if (target instanceof HTMLInputElement && target.dataset.sweep) {
            if (target.checked) st.sweepTicked.add(target.dataset.sweep);
            else st.sweepTicked.delete(target.dataset.sweep);
            changed();
            return;
        }
        if (target instanceof HTMLInputElement && target.id === 'useWorktree') {
            st.worktree = target.checked;
            prefs.set('worktree', st.worktree);
        }
    });

    panel.addEventListener('click', e => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
        const sel = selected();
        if (!b || !sel) return;
        const act = b.dataset.act ?? '';
        sound.cue(act === 'open-crystal' ? 'crystal' : act === 'open-book' ? 'page' : 'click');
        if (act === 'project-task' && !byId<HTMLTextAreaElement>('projectPrompt').value.trim()) {
            toast('Tell the helper what to do first.');
            return;
        }
        if (act === 'topic-start' && !byId<HTMLTextAreaElement>('topicQuestion').value.trim()) {
            toast('Say what it is about first.');
            return;
        }
        // Moving a house on asks first, in the details of that house: the modal stays.
        if (TERMINAL_ACTIONS.includes(act) && b.dataset.kind !== 'stage') setTimeout(() => modal.close(), 0);
        if (act === 'pr-task') prAction(b);
        else if (act === 'open-session' && b.dataset.id) void openSession(b.dataset.id, b);
        else if (act === 'open-term' && b.dataset.id) dock.show(b.dataset.id);
        else if (act === 'cancel-queued' && b.dataset.id) void cancelQueued(b.dataset.id);
        else if (act === 'copy-review' && sel.kind === 'pr') copy(REVIEW_PROMPT(sel), 'Review prompt');
        else if (act === 'copy-standup' && st.standup) copy(st.standup.text, 'Stand-up');
        else if (act === 'open-book' && b.dataset.id) {
            void loadBook(b.dataset.id).then(changed);
        } else if (act === 'open-crystal') {
            st.crystal = Number(b.dataset.start);
            changed();
        } else if (act === 'fresh-helper' && b.dataset.id) {
            void freshHelper(b, b.dataset.id);
        } else if (act === 'server-power' && sel.kind === 'project') {
            void powerServer(b, sel);
        } else if (act === 'wake-village' || act === 'restart-env') {
            void wake(act === 'restart-env' ? (b.dataset.name ?? null) : null);
        } else if (act === 'sweep-tick-all' && st.sweeper) {
            const group = sweepRows(st.sweeper).filter(row => row.group === b.dataset.group);
            const all = group.every(row => st.sweepTicked.has(row.key));
            for (const row of group) {
                if (all) st.sweepTicked.delete(row.key);
                else st.sweepTicked.add(row.key);
            }
            changed();
        } else if (act === 'sweep-away') {
            void sweepAway(b);
        } else if (act === 'museum-back') {
            st.crystal = null;
            changed();
        } else if (act === 'library-back') {
            st.book = null;
            changed();
        } else if (act === 'copy-book-path' && st.book) copy(st.book.path, 'The path');
        else if (act === 'give-book') giveBook(b);
        else if (act === 'ask-library') askLibrary(b);
        else if (act === 'topic-start') startTopic(b);
        else if (act === 'topic-resume' && b.dataset.id) continueSession(b.dataset.id, 'the library', b);
        else if (act === 'new-issue') void newIssue(b);
        else if (act === 'draft-issue') draftIssue(b);
        else if (act === 'lab-start') startTest(b);
        else if (act === 'board-go' || act === 'mayor-act') {
            const board = mayorBoard();
            const item = (b.dataset.list === 'others' ? board?.others : board?.mine)?.[Number(b.dataset.i)];
            if (item && act === 'mayor-act') mayorAct(b, item);
            if (item?.target) deps.focus(item.target);
        } else if (act === 'bundle-finish' && sel.kind === 'site' && !sel.finishedAt) {
            b.disabled = true;
            const name = sel.name;
            api.finishBundle({ name })
                .then(answer => {
                    setBundles(answer.bundles, answer.finished);
                    const stone = st.lay?.sites.find(site => site.finishedAt && site.name === name);
                    if (stone) select(stone);
                    toast(`${name} is finished: a memorial stone stands in its place.`, 'ok');
                    changed();
                })
                .catch((err: Error) => {
                    b.disabled = false;
                    toast(`Could not finish the bundle: ${err.message}`);
                });
        } else if (act === 'site-foreman' && sel.kind === 'site') {
            startBundleForeman(sel.name, sel.keys, b);
        } else if (act === 'site-resume' && sel.kind === 'site' && b.dataset.id) {
            continueSession(b.dataset.id, `bundle ${sel.name}`, b);
        } else if (act === 'overview' && sel.kind === 'flat' && st.tasks?.overview) {
            const task = st.tasks.overview;
            const keys = sel.floors.map(floor => floor.key).join(', ');
            sendTask(b, {
                key: sel.key,
                prompt: fill(task.prompt, { key: sel.key, title: sel.name, keys }),
                label: task.label.toLowerCase(),
            });
        } else if (act === 'resume-helper' && sel.kind === 'flat' && b.dataset.id) {
            b.disabled = true;
            dock.resume(sel.label ? null : sel.key, b.dataset.id)
                .then(result => resumed(result, sel.key))
                .catch((err: Error) => {
                    b.disabled = false;
                    toast(`Could not continue the helper: ${err.message}`);
                });
        } else if (act === 'foreman' && sel.kind === 'flat' && sel.label && st.tasks?.label) {
            const task = st.tasks.label;
            const open = (sel.list ?? sel.floors).filter(floor => floor.status !== 'done').map(floor => floor.key);
            sendTask(b, {
                key: null,
                labelGroup: sel.label,
                title: `Label ${sel.label}`,
                prompt: fill(task.prompt, { label: sel.label, keys: open.join(', ') }),
                label: task.label.toLowerCase(),
            });
        } else if (act === 'foreman' && sel.kind === 'flat' && st.tasks?.epic) {
            const task = st.tasks.epic;
            sendTask(b, { key: sel.key, prompt: fill(task.prompt, { key: sel.key, title: sel.name }), label: task.label.toLowerCase() });
        } else if (act === 'show-house') {
            const house = st.lay?.houses.find(h => h.key === b.dataset.key);
            if (house) select(house);
        } else if (act === 'tower-tab') {
            st.towerTab = b.dataset.tab === 'hours' ? 'hours' : 'standup';
            render();
            if (st.towerTab === 'hours') void loadTimesheet().then(changed);
        } else if (act === 'ts-week') {
            const step = Number(b.dataset.step);
            const base = step && st.timesheetFrom ? new Date(`${st.timesheetFrom}T12:00:00`) : new Date();
            base.setDate(base.getDate() + step);
            st.timesheet = null;
            render();
            void loadTimesheet(mondayOf(base)).then(changed);
        } else if (act === 'ts-recalc' && b.dataset.date) {
            const date = b.dataset.date;
            const value = (part: string): number | undefined => {
                const raw =
                    panel
                        .querySelector<HTMLInputElement>(`#${CSS.escape(`ts-${date}-${part}`)}`)
                        ?.value.trim()
                        .replace(',', '.') ?? '';
                return raw === '' || !Number.isFinite(Number(raw)) ? undefined : Math.round(Number(raw) * 4) * 15;
            };
            const worked = value('worked');
            const off = value('off');
            st.timesheetSaid[date] = { ...(worked === undefined ? {} : { worked }), ...(off ? { off } : {}) };
            clearDayLines(date, Number(b.dataset.rows) || 0);
            b.disabled = true;
            void loadTimesheet().then(() => {
                lastHtml = '';
                changed();
            });
        } else if (act === 'ts-book' && b.dataset.date) {
            void bookDay(b, b.dataset.date, Number(b.dataset.rows) || 0);
        } else if (act === 'refresh-standup') {
            st.standup = null;
            st.standupError = null;
            render();
            void loadStandup(true).then(changed);
        } else if (act === 'bundle-new' && sel.kind === 'issue') {
            const name = byId<HTMLInputElement>('bundleName').value.trim();
            if (!name) toast('Give the bundle a name first.');
            else void putInBundle(name, sel.key, true);
        } else if (sel.kind === 'issue') issueAction(b, sel);
        else if (sel.kind === 'project') projectAction(b, sel);
    });

    /** Empties a day's lines in the panel, so a new proposal is not covered by what was typed before. */
    function clearDayLines(date: string, rows: number): void {
        for (let i = 0; i < rows; i++)
            for (const part of ['key', 'hours', 'desc']) {
                const input = panel.querySelector<HTMLInputElement>(`#${CSS.escape(`ts-${date}-${i}-${part}`)}`);
                if (input) input.value = '';
            }
    }

    /** Books the lines of a day in Tempo as they stand in the panel, after you say yes (ADR 0076). */
    async function bookDay(b: HTMLButtonElement, date: string, rows: number): Promise<void> {
        const lines: BookDayRequest['lines'] = [];
        for (let i = 0; i < rows; i++) {
            const field = (part: string) =>
                panel.querySelector<HTMLInputElement>(`#${CSS.escape(`ts-${date}-${i}-${part}`)}`)?.value.trim() ?? '';
            const key = field('key').toUpperCase();
            const minutes = Math.round((Number(field('hours').replace(',', '.')) || 0) * 4) * 15;
            if (key && minutes > 0) lines.push({ key, minutes, description: field('desc') || `Working on issue ${key}` });
        }
        if (!lines.length) {
            toast('Nothing to book on that day.');
            return;
        }
        const total = lines.reduce((sum, line) => sum + line.minutes, 0) / 60;
        const day = new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
        if (!(await ask(`Book ${total}h in ${lines.length} line${lines.length === 1 ? '' : 's'} on ${day} in Tempo?`, { yes: 'Book' })))
            return;
        b.disabled = true;
        try {
            await api.bookDay({ date, lines });
            toast(`Booked ${total}h on ${day}.`, 'ok');
            clearDayLines(date, rows);
            delete st.timesheetSaid[date];
            lastHtml = '';
            await loadTimesheet();
        } catch (err) {
            toast(`Could not book: ${(err as Error).message}`);
        } finally {
            b.disabled = false;
        }
        changed();
    }

    /** Asks a bundle's site manager, or starts him (ADR 0066). */
    function startBundleForeman(name: string, keys: string[], button: HTMLButtonElement): void {
        const task = st.tasks?.bundle;
        if (!task) return;
        sendTask(button, {
            key: null,
            bundle: name,
            prompt: fill(task.prompt, { title: name, keys: keys.join(', ') }),
            label: task.label.toLowerCase(),
        });
    }

    /** A fresh helper about a topic, standing at the library (ADR 0071). */
    function startTopic(button: HTMLButtonElement): void {
        const task = st.tasks?.topic;
        const question = byId<HTMLTextAreaElement>('topicQuestion').value.trim();
        if (!task || !question) return;
        const short = question.length > 30 ? `${question.slice(0, 30)}…` : question;
        sendTask(button, {
            key: null,
            library: true,
            forceNew: true,
            title: short,
            prompt: fill(task.prompt, { question }),
            label: `a session about "${short}"`,
        });
    }

    function continueSession(id: string, at: string, button: HTMLButtonElement): void {
        button.disabled = true;
        dock.resume(null, id)
            .then(result => resumed(result, at))
            .catch((err: Error) => {
                button.disabled = false;
                toast(`Could not continue the helper: ${err.message}`);
            });
    }

    return {
        bundleForeman: startBundleForeman,
        continueHelper: continueSession,
        showTerminal(id) {
            dock.show(id);
        },
        async trouble(source, error) {
            const task = st.tasks?.trouble;
            if (!task) {
                toast(error, 'error');
                return;
            }
            if (!(await ask(`${source}: ${error}`, { yes: task.label, no: 'Close' }))) return;
            try {
                await routeTask({
                    key: null,
                    title: `${source} problem`,
                    prompt: fill(task.prompt, { source, error }),
                    label: `find out what is wrong with ${source}`,
                    forceNew: true,
                });
            } catch (err) {
                toast(`Could not reach a helper: ${(err as Error).message}`);
            }
        },
        open(obj) {
            sound.cue(OPEN_CUE[obj.kind] ?? 'open');
            select(obj);
            if (!modal.open) modal.showModal();
            if (obj.kind === 'issue') {
                // Opening a house reads its mail: the flag goes down.
                freshMail = { key: obj.key, ids: unreadMail(obj).map(letter => letter.id) };
                markMailRead(obj);
                changed();
            }
            if (obj.kind === 'museum') st.crystal = null;
            if (obj.kind === 'library') {
                st.book = null;
                void loadShelves().then(changed);
            }
            if (obj.kind === 'tower') {
                // Opening the stand-up stops the bell for today.
                standupOpened();
                void loadStandup(false).then(changed);
                if (st.towerTab === 'hours') void loadTimesheet().then(changed);
            }
        },
        isOpen: () => modal.open,
        render,
    };
}
