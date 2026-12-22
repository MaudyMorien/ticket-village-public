// The bar above the map: counters that take you somewhere, your view choices, sound and the workday sun.
import { byId } from './dom.js';
import { icon, iconOnly, type IconName, withIcon } from './icons.js';
import { liveProblems } from './live.js';
import { esc, hhmm, lineReason } from './panel.js';
import { changed, mayorBoard, prefs, type Selectable, st, type TimeMode, towerRinging, unreadMail, villageAsleep } from './state.js';
import { type NatureNow, sound } from './sound.js';
import { PART_OF_DAY_HOUR, skyAt, skyByClock } from './clock.js';
import { currentSeason } from './sprites.js';
import { chooseTheme, theme, type ThemeId, THEMES } from './theme.js';
import { toast } from './toast.js';

const MODE_LABEL: Record<TimeMode, string> = {
    auto: 'Time: follows the clock',
    dawn: 'Time: sunrise',
    day: 'Time: day',
    dusk: 'Time: sunset',
    night: 'Time: night',
};
const NEXT_MODE: Record<TimeMode, TimeMode> = { auto: 'dawn', dawn: 'day', day: 'dusk', dusk: 'night', night: 'auto' };

export interface Toolbar {
    renderStats(): void;
    updating(): void;
    updated(at: number): void;
    notUpdated(): void;
    /** Plays a short chime when sounds are on: a helper started waiting for you. */
    chime(): void;
}

export function createToolbar(deps: {
    focus(obj: Selectable | null | undefined): void;
    refresh(): void;
    trouble(source: string, error: string): void;
}): Toolbar {
    const statsEl = byId('stats');
    const updatedEl = byId('updated');

    const dayNight = byId('dayNight');
    const MODE_ICON: Record<TimeMode, IconName> = { auto: 'clock', dawn: 'dawn', day: 'sun', dusk: 'dusk', night: 'moon' };
    const syncMode = (): void =>
        iconOnly(dayNight, MODE_ICON[st.mode] ?? 'clock', `${MODE_LABEL[st.mode] ?? MODE_LABEL.auto}. Click for the next part of the day.`);
    dayNight.addEventListener('click', () => {
        st.mode = NEXT_MODE[st.mode] ?? 'auto';
        prefs.set('mode', st.mode);
        syncMode();
        changed();
    });
    syncMode();

    // Another world for the same village (ADR 0079): the page reloads to draw it.
    const themePick = byId('themePick') as HTMLSelectElement;
    for (const [id, { name }] of Object.entries(THEMES)) themePick.add(new Option(name, id, false, id === theme));
    themePick.addEventListener('change', () => chooseTheme(themePick.value as ThemeId));

    // The legend under the map takes room; it can be put away, and stays so after a reload.
    const legendBtn = byId('legendBtn');
    const legendEl = byId('legend');
    const syncLegend = (): void => {
        const shown = prefs.get('legend', true);
        legendEl.hidden = !shown;
        legendBtn.setAttribute('aria-pressed', String(shown));
        iconOnly(legendBtn, 'legend', shown ? 'Legend: on. Click to put it away.' : 'Legend: off. Click to show it under the map.');
    };
    legendBtn.addEventListener('click', () => {
        prefs.set('legend', !prefs.get('legend', true));
        syncLegend();
    });
    syncLegend();

    // Sounds are on unless you turned them off; the tune only when you turned it on. Both are remembered.
    const soundBtn = byId('sound');
    const musicBtn = byId('music');
    const natureBtn = byId('nature');
    const syncSound = (): void => {
        const nature = sound.nature();
        natureBtn.setAttribute('aria-pressed', String(nature));
        iconOnly(
            natureBtn,
            nature ? 'bird' : 'birdOff',
            nature
                ? sound.blocked()
                    ? 'Nature: click to hear.'
                    : 'Nature: on. Click to stop the birds and crickets.'
                : 'Nature: off. Click for birds and crickets that follow the time of day.',
        );
        const on = sound.effects();
        soundBtn.setAttribute('aria-pressed', String(on));
        iconOnly(
            soundBtn,
            on ? 'soundOn' : 'soundOff',
            on ? 'Sound: on. The bell, chimes and clicks; click to mute.' : 'Sound: off. Click for the bell, chimes and clicks.',
        );
        const music = sound.music();
        musicBtn.setAttribute('aria-pressed', String(music));
        // After a reload the browser waits for a click before the tune may play.
        iconOnly(
            musicBtn,
            music ? 'musicOn' : 'musicOff',
            music
                ? sound.blocked()
                    ? 'Music: click to play.'
                    : 'Music: on. Click to stop the tune.'
                : 'Music: off. Click for a quiet tune.',
        );
    };
    sound.setEffects(prefs.get('sound', true));
    sound.setMusic(prefs.get('music', false));
    // Birds, crickets and an owl that follow the light over the village and the season (ADR 0043); off unless you turn them on.
    const natureNow = (): NatureNow => ({
        dark: (st.mode === 'auto' ? skyByClock(new Date()) : skyAt(PART_OF_DAY_HOUR[st.mode])).dark,
        season: currentSeason(),
        owl: [...st.helpers.values()].some(helper => helper.session.state === 'working'),
    });
    sound.setNature(prefs.get('nature', false), natureNow);
    natureBtn.addEventListener('click', () => {
        if (sound.nature() && sound.blocked()) return;
        sound.setNature(!sound.nature());
        prefs.set('nature', sound.nature());
        syncSound();
    });
    soundBtn.addEventListener('click', () => {
        sound.setEffects(!sound.effects());
        prefs.set('sound', sound.effects());
        syncSound();
        sound.cue('waiting');
    });
    musicBtn.addEventListener('click', () => {
        // On, but waiting for a click: this click starts it rather than turning it off.
        if (sound.music() && sound.blocked()) return;
        sound.setMusic(!sound.music());
        prefs.set('music', sound.music());
        syncSound();
    });
    syncSound();
    sound.onReady(syncSound);
    const chime = (): void => sound.cue('waiting');

    byId('refresh').addEventListener('click', deps.refresh);
    withIcon(byId('refresh'), 'refresh', 'Refresh');

    // The sun walks along the workday from 08:00 to 18:00; outside it, the moon.
    function tickSun(): void {
        const d = new Date();
        const h = d.getHours() + d.getMinutes() / 60;
        const sun = byId('sun');
        sun.style.left = `${Math.max(0, Math.min(1, (h - 8) / 10)) * 100}%`;
        sun.classList.toggle('moon', h < 8 || h >= 18);
        byId('daytrack').title = `Workday 08:00 to 18:00, now ${hhmm(d)}`;
    }
    tickSun();
    setInterval(tickSun, 60 * 1000);

    function renderStats(): void {
        statsEl.innerHTML = '';
        const chip = (text: string, color: string | null, onClick?: () => void, extra = '', mark?: IconName): void => {
            const el = document.createElement(onClick ? 'button' : 'span');
            el.className = `stat ${extra}`;
            if (onClick) {
                (el as HTMLButtonElement).type = 'button';
                el.addEventListener('click', onClick);
            }
            el.innerHTML = `${mark ? icon(mark, 16) : color ? `<i style="--sc:${color}"></i>` : ''}${text}`;
            statsEl.appendChild(el);
        };
        const world = st.world;
        if (world && !world.jira.ok)
            chip(
                world.jira.stale ? 'Jira does not answer' : world.jira.configured ? 'Jira problem' : 'Jira not connected',
                null,
                () => deps.trouble('Jira', world.jira.error ?? ''),
                'alert',
                'warning',
            );
        if (world && !world.github.ok)
            chip(
                world.github.configured ? 'GitHub problem' : 'GitHub not connected',
                null,
                () => deps.trouble('GitHub', world.github.error ?? ''),
                'alert',
                'warning',
            );
        if (world?.acc?.vpn?.up === false)
            chip(
                'VPN is off',
                null,
                () => toast('Acceptance is reached through the VPN: turn it on and the mist over the acc island lifts.'),
                'alert',
                'warning',
            );
        const lay = st.lay;
        if (!lay) return;
        // The mayor: everything that is up to you, in one list (ADR 0044).
        const todo = mayorBoard()?.mine.length ?? 0;
        if (lay.mayor)
            chip(todo ? `<b>${todo}</b> to do` : 'Nothing to do', null, () => deps.focus(lay.mayor), todo ? 'wait' : '', 'clock');
        if (lay.tower && towerRinging())
            chip(`Stand-up at ${st.world?.standupTime ?? ''}`, null, () => deps.focus(lay.tower), 'wait', 'bell');
        // Your houses with the deploy label: their pull request may be merged (ADR 0033).
        const ready = lay.moving.filter(h => h.owner === 'me');
        if (ready.length) chip(`<b>${ready.length}</b> ready to merge`, '#4b9a46', () => deps.focus(ready[0]!), 'wait');
        // Your houses in Testing whose tester still has to be asked (ADR 0036).
        const ask = lay.houses.filter(h => h.testerAskedAt === null);
        if (ask.length)
            chip(`<b>${ask.length}</b> ${ask.length === 1 ? 'tester' : 'testers'} to ask`, '#d23b2b', () => deps.focus(ask[0]!), 'wait');
        const poke = lay.houses.filter(h => h.pokeTester);
        if (poke.length)
            chip(
                `<b>${poke.length}</b> ${poke.length === 1 ? 'tester' : 'testers'} to poke`,
                '#3c5fa8',
                () => deps.focus(poke[0]!),
                'wait',
            );
        const waiting = [...st.helpers.values()].filter(h => h.session.state === 'waiting');
        if (waiting.length)
            chip(
                `${waiting.length === 1 ? '1 helper is' : `${waiting.length} helpers are`} waiting for you`,
                null,
                () => deps.focus(waiting[0].home || waiting[0]),
                'wait',
                'lantern',
            );
        // Room for helpers: how many are at work, how much memory is free, and who waits in line (ADR 0023).
        const room = st.room;
        if (room) {
            const tight = room.minMemoryFree > 0 && room.memoryFree !== null && room.memoryFree < room.minMemoryFree + 10;
            if (room.memoryFree !== null)
                chip(
                    `Memory <b>${room.memoryFree}%</b> free`,
                    null,
                    () =>
                        toast(
                            room.minMemoryFree
                                ? `New helpers wait in line while less than ${room.minMemoryFree}% of memory is free (MIN_FREE_MEMORY in .env).`
                                : 'Memory is not watched: set MIN_FREE_MEMORY in .env to let new helpers wait when it runs low.',
                        ),
                    tight ? 'alert' : '',
                    tight ? 'warning' : undefined,
                );
            if (room.maxWorking > 0 && room.working > 0)
                chip(`At work <b>${room.working}/${room.maxWorking}</b>`, null, () =>
                    toast(
                        `At most ${room.maxWorking} helpers work at once (MAX_WORKING_HELPERS in .env); idle and waiting helpers do not count.`,
                    ),
                );
        }
        if (st.queued.length) {
            const first = st.queued[0]!;
            chip(
                `${st.queued.length} in line`,
                null,
                () => {
                    const house = lay.houses.find(h => h.key === first.key) ?? lay.projectHouses.find(p => p.id === first.project);
                    if (house) deps.focus(house);
                    toast(`${first.title} waits in line: ${lineReason(first, room)}.`);
                },
                'wait',
                'lantern',
            );
        }
        if (villageAsleep() && lay.generator) {
            const asleep = st.generator?.engine !== 'up' ? 'Docker is off' : 'The village sleeps';
            chip(asleep, null, () => deps.focus(lay.generator), 'alert', 'warning');
        }
        for (const project of lay.projectHouses) {
            const problems = project.live ? liveProblems(project.live) : [];
            if (problems.length)
                chip(
                    `${esc(project.name)}: ${problems[0]}${problems.length > 1 ? ` +${problems.length - 1}` : ''}`,
                    null,
                    () => deps.focus(project),
                    'alert',
                    'warning',
                );
        }
        const withMail = lay.houses.filter(h => unreadMail(h).length);
        if (withMail.length) {
            const letters = withMail.reduce((n, h) => n + unreadMail(h).length, 0);
            chip(letters === 1 ? '1 letter for you' : `${letters} letters for you`, null, () => deps.focus(withMail[0]), 'alert', 'letter');
        }
        // Your pull requests to fix, and those whose issue may be merged (a moving van at the door), as on the mayor's
        // board (ADR 0044). Approved ones still waiting for the deploy label wait for someone else.
        const merging = new Set(lay.moving.map(h => h.key));
        const attention = [...lay.housePrs, ...lay.farm].filter(
            p =>
                p.author === 'me' &&
                !p.draft &&
                (['sick', 'restless', 'chatty'].includes(p.mood) || (p.mood !== 'merged' && p.key !== null && merging.has(p.key))),
        );
        if (attention.length)
            chip(
                attention.length === 1 ? '1 PR needs you' : `${attention.length} PRs need you`,
                null,
                () => deps.focus(attention[0].house ?? attention[0]),
                'alert',
                'paw',
            );
        const waitingForMe = lay.shelter.filter(p => p.place === 'shelter' && !p.myReview);
        if (waitingForMe.length)
            chip(
                `${waitingForMe.length} review request${waitingForMe.length === 1 ? '' : 's'}`,
                null,
                () => deps.focus(waitingForMe[0]!),
                'alert',
                'sheep',
            );
    }

    return {
        renderStats,
        updating: () => {
            updatedEl.textContent = 'Updating…';
        },
        updated: at => {
            updatedEl.textContent = `Updated ${hhmm(new Date(at))}`;
        },
        notUpdated: () => {
            updatedEl.textContent = 'Not updated';
        },
        chime,
    };
}
