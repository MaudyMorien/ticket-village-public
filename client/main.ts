// Boots the page: creates the parts, wires them together and starts polling.
import { createDetails } from './details.js';
import { createDock } from './dock.js';
import { byId } from './dom.js';
import { createLabels } from './labels.js';
import { drawLegend } from './legend.js';
import { syncPostman } from './postman.js';
import { createRenderer } from './render.js';
import {
    changed,
    loadGenerator,
    loadBundles,
    loadSweeper,
    loadSessions,
    loadTasks,
    loadWorld,
    onChange,
    st,
    towerRinging,
    unreadMail,
} from './state.js';
import { toast } from './toast.js';
import { createToolbar } from './toolbar.js';
import { createBundleBar } from './bundle-bar.js';
import { createViewport, type Viewport } from './viewport.js';
import { showInTab } from './favicon.js';
import { sound } from './sound.js';

const WORLD_EVERY = 60 * 1000;
// A tab nobody looks at reads Jira and GitHub less often; the tab icon still catches new mail (ADR 0063).
const WORLD_EVERY_HIDDEN = 5 * 60 * 1000;
const SESSIONS_EVERY = 4 * 1000;

// The renderer draws what the viewport shows; the viewport is made right after it.
let view: Viewport | null = null;
const renderer = createRenderer(byId<HTMLCanvasElement>('cv'), () => view?.camera() ?? null);
const dock = createDock({
    toast,
    onChange: () => {
        st.testing = dock.live().filter(t => t.alive && (t.purpose === 'test' || t.purpose === 'research')).length;
        changed();
    },
});
const details = createDetails(dock, {
    generatorBusy: () => void refreshGenerator(),
    sweeperBusy: () => void refreshSweeper(),
    worldChanged: () => refreshWorld(true),
    focus: obj => viewport.focus(obj),
});
const viewport = createViewport(renderer.canvas, { open: details.open, redraw: renderer.redraw, modalOpen: details.isOpen });
view = viewport;
const labels = createLabels({ open: details.open, dragged: viewport.dragged });
const toolbar = createToolbar({
    focus: viewport.focus,
    refresh: () => void refreshWorld(true),
    trouble: (source, error) => void details.trouble(source, error),
});

const bundleBar = createBundleBar({
    open: details.open,
    focus: obj => viewport.focus(obj),
    foreman: details.bundleForeman,
    continueHelper: details.continueHelper,
    showTerminal: details.showTerminal,
});

onChange(() => {
    // Bundles changed the map (ADR 0067): fit it and put the labels on it again.
    if (st.relaid && st.lay) {
        st.relaid = false;
        if (renderer.resize()) viewport.refit();
        labels.rebuild(st.lay);
    }
    details.render();
    bundleBar.render();
    toolbar.renderStats();
    labels.sync();
    renderer.redraw();
    // The tab tells what waits for you: a helper first, then the stand-up, then new mail.
    const waiting = [...st.helpers.values()].filter(h => h.session.state === 'waiting').length;
    const mail = st.lay?.houses.some(h => unreadMail(h).length) ?? false;
    showInTab(waiting ? 'waiting' : towerRinging() ? 'standup' : mail ? 'mail' : null, waiting);
});

let worldAt = 0;
async function refreshWorld(fresh: boolean): Promise<void> {
    worldAt = Date.now();
    toolbar.updating();
    try {
        const world = await loadWorld(fresh);
        syncPostman();
        if (renderer.resize()) viewport.refit();
        if (st.lay) labels.rebuild(st.lay);
        toolbar.updated(world.generatedAt);
        changed();
    } catch (err) {
        toolbar.notUpdated();
        toast(`Couldn't load the village: ${(err as Error).message}`);
    }
}

async function refreshSessions(): Promise<void> {
    try {
        if (await loadSessions()) toolbar.chime();
        changed();
    } catch {
        // The server is probably restarting; try again on the next tick.
    }
}

drawLegend();
changed();
void dock.restore();
loadTasks()
    .then(changed)
    .catch(() => toast('Could not load tasks.json.'));
void refreshWorld(false);
void refreshSessions();
loadBundles()
    .then(changed)
    .catch(() => toast('Could not read your bundles.'));
setInterval(() => {
    if (Date.now() - worldAt >= (document.hidden ? WORLD_EVERY_HIDDEN : WORLD_EVERY) - 1000) void refreshWorld(false);
}, WORLD_EVERY);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - worldAt >= WORLD_EVERY) void refreshWorld(false);
});
setInterval(() => void refreshSessions(), SESSIONS_EVERY);
renderer.start();

// The generator: read every 20 seconds, and every 2 while it wakes the village up.
let generatorTimer: ReturnType<typeof setTimeout> | null = null;
async function refreshGenerator(): Promise<void> {
    if (generatorTimer) clearTimeout(generatorTimer);
    try {
        if (await loadGenerator()) {
            const failed = st.generator?.environments.filter(e => e.state === 'failed') ?? [];
            sound.cue(failed.length ? 'waiting' : 'wake');
            if (failed.length) toast(`Could not restart ${failed.map(e => e.name).join(', ')}.`);
            else toast('The village is awake.', 'ok');
        }
        changed();
    } catch {
        // The server is probably restarting; try again on the next tick.
    }
    generatorTimer = setTimeout(() => void refreshGenerator(), st.generator?.busy ? 2000 : 20_000);
}
void refreshGenerator();

// The sweeper: read every minute, and every two seconds while he sweeps; the server looks at the worktrees
// again every quarter of an hour (ADR 0060).
let sweeperTimer: ReturnType<typeof setTimeout> | null = null;
async function refreshSweeper(): Promise<void> {
    if (sweeperTimer) clearTimeout(sweeperTimer);
    try {
        const done = await loadSweeper();
        if (done) {
            const n = done.removed.length;
            const swept = `Swept away ${n} thing${n === 1 ? '' : 's'}`;
            if (done.failed.length)
                toast(
                    `${swept}; ${done.failed.length} stayed: ${done.failed.map(f => `${f.path.split('/').pop()} (${f.error})`).join(', ')}`,
                );
            else toast(`${swept}.`, 'ok');
        }
        changed();
    } catch {
        // The server is probably restarting; try again on the next tick.
    }
    sweeperTimer = setTimeout(() => void refreshSweeper(), st.sweeper?.sweeping ? 2000 : 60_000);
}
void refreshSweeper();

// The bell: it rings when the stand-up comes near and again every five minutes until you open it.
const BELL_AGAIN = 5 * 60 * 1000;
let ringing = false;
let rangAt = 0;
setInterval(() => {
    const now = towerRinging();
    if (now && (!ringing || Date.now() - rangAt >= BELL_AGAIN)) {
        sound.cue('bell');
        rangAt = Date.now();
    }
    if (now !== ringing) changed();
    ringing = now;
}, 15 * 1000);
