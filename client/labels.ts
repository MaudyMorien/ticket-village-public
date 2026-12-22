// The HTML overlay over the map: signs for villages and pens, and a button label per house and pen animal.
import { theme } from './theme.js';
import { byId } from './dom.js';
import type { Layout } from './layout.js';
import { BARN_SCALE, epicSlots, H, ISLAND, LIGHTHOUSE, PENS, plotPos, SQUARE, T, W } from './map.js';
import { esc, gigabytes, MOODS, prMoodLabel, STAGES } from './panel.js';
import { appColor, STAGE_COLOR } from './sprites.js';
import { sweepBytes, sweepRows } from './sweep.js';
import { bundled, generatorShown, mayorBoard, shownBundle, sweeperShown, type Selectable, selected, st } from './state.js';

export interface Labels {
    rebuild(lay: Layout): void;
    /** Marks the selected label and dims labels that are not yours when "only mine" is on. */
    sync(): void;
}

const pct = (v: number, total: number): string => `${(v / total) * 100}%`;
const brokenNote = (n: number): string[] => (n ? [`${n} give${n === 1 ? 's' : ''} a server error`] : []);

export function createLabels(deps: { open(obj: Selectable): void; dragged(): boolean }): Labels {
    const overlay = byId('overlay');
    let labels = new Map<Selectable, HTMLButtonElement>();

    function sign(x: number, y: number, html: string): void {
        const el = document.createElement('div');
        el.className = 'sign';
        el.style.left = pct(x, W);
        el.style.top = pct(y, H);
        el.innerHTML = html;
        overlay.appendChild(el);
    }

    function label(obj: Selectable, x: number, y: number, html: string, aria: string): void {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'lbl';
        b.style.left = pct(x, W);
        b.style.top = pct(y, H);
        b.innerHTML = html;
        b.setAttribute('aria-label', aria);
        b.title = aria;
        b.addEventListener('click', () => {
            if (!deps.dragged()) deps.open(obj);
        });
        overlay.appendChild(b);
        labels.set(obj, b);
    }

    const avatar = (lay: Layout, id: string): string => {
        const person = lay.people[id];
        return person ? `<span class="ava" style="--c:${person.color}">${esc(person.ini)}</span>` : '';
    };

    return {
        rebuild(lay) {
            overlay.innerHTML = '';
            labels = new Map();
            for (const v of lay.villages) {
                const extra = v.hidden ? `<small>+${v.hidden} more</small>` : '';
                const note = v.owner && v.owner !== 'me' ? '<small>open work</small>' : '';
                sign((v.vx + 1) * T, (v.vy - 1) * T + 1, `${esc(v.name)}${note}${extra}`);
            }
            for (const p of PENS) {
                const extra = lay.hidden[p.id] ? `<small>+${lay.hidden[p.id]} more</small>` : '';
                sign((p.vx + 1) * T, (p.vy - 1) * T + 1, `${esc(p.name)}<small>${esc(p.note)}</small>${extra}`);
            }
            const district = epicSlots()[0];
            if (district !== undefined && (lay.flats.length || lay.sites.length)) {
                const at = plotPos(district);
                const n = lay.flats.length;
                const b = lay.sites.filter(site => !site.finishedAt).length;
                const what = [n ? `${n} epic${n === 1 ? '' : 's'}` : '', b ? `${b} bundle${b === 1 ? '' : 's'}` : '']
                    .filter(Boolean)
                    .join(', ');
                sign((at.vx + 1) * T, (at.vy - 1) * T + 1, `Epic district<small>${what} in the village</small>`);
            }
            for (const site of lay.sites) {
                const n = site.keys.length;
                if (site.finishedAt) {
                    label(site, site.hx + 20, site.hy + 4, `${esc(site.name)} <small>finished</small>`, `Bundle ${site.name}: finished`);
                    continue;
                }
                label(
                    site,
                    site.hx + 20,
                    site.hy + 4,
                    `${esc(site.name)} <small>${n} issue${n === 1 ? '' : 's'}</small>`,
                    `Bundle ${site.name}: ${n} issues`,
                );
            }
            for (const f of lay.flats) {
                const more = f.hidden ? ` +${f.hidden}` : '';
                label(
                    f,
                    f.hx + 24,
                    f.hy + 4,
                    `${esc(f.label ?? f.key.split('-').pop())} <small>${f.done}/${f.total}${more}</small>`,
                    f.label
                        ? `Label ${f.label}: ${f.done} of ${f.total} issues done`
                        : `${f.name} (${f.key}): ${f.done} of ${f.total} stories done`,
                );
            }
            if (SQUARE) {
                const done = lay.decorations.length + lay.hiddenDecorations;
                const note = done
                    ? `<small>${done} issue${done === 1 ? '' : 's'} done this ${lay.season}</small>`
                    : '<small>stand-up</small>';
                sign((SQUARE.vx + 1) * T, (SQUARE.vy - 1) * T + 1, `Village square${note}`);
            }
            if (ISLAND && lay.acc) {
                const acc = lay.acc;
                const notes =
                    acc.vpn?.up === false
                        ? ['in the mist: the VPN is off']
                        : !acc.ok
                          ? ['acceptance cannot be reached']
                          : [
                                ...(acc.storm && acc.redis
                                    ? [`storm: Redis ${Math.round((acc.redis.used / acc.redis.max) * 100)}% full`]
                                    : []),
                                ...(acc.booths.length ? [] : ['none of your issues is on acc']),
                                ...brokenNote(acc.booths.filter(b => b.apps.some(app => app.health === 'broken')).length),
                            ];
                sign((ISLAND.vx + 2) * T, (ISLAND.vy - 1) * T + 1, `Acc island${notes.map(n => `<small>${esc(n)}</small>`).join('')}`);
                if (LIGHTHOUSE && acc.vpn) {
                    const vpn = acc.vpn.up ? `VPN on${acc.vpn.via ? ` (${esc(acc.vpn.via)})` : ''}` : 'VPN off';
                    sign(LIGHTHOUSE.x + 4, LIGHTHOUSE.y - T + 1, `${theme === 'space' ? 'Beacon' : 'Lighthouse'}<small>${vpn}</small>`);
                }
            }
            for (const b of lay.booths) {
                const pennants = b.apps.map(app => `<i class="sd" style="--sc:${appColor(lay.accApps, app.app)}"></i>`).join('');
                label(
                    b,
                    b.hx + 16,
                    b.hy + 34,
                    `${pennants}${esc(b.key.split('-').pop())}${b.apps.some(app => app.health === 'broken') ? '<b class="err">!</b>' : ''}`,
                    `${b.key} on acceptance: ${b.apps.map(a => a.app).join(', ')}`,
                );
            }
            if (lay.library) label(lay.library, lay.library.hx + 24, lay.library.hy + 50, 'Library', 'Library: the memory of Claude Code');
            // Its text follows the generator, which is read more often than the village: see sync().
            if (lay.generator) label(lay.generator, lay.generator.hx + 20, lay.generator.hy + 36, '', 'Generator');
            // Its text follows the sweeper, which is read on its own: see sync().
            if (lay.sweeper) label(lay.sweeper, lay.sweeper.hx + 6, lay.sweeper.hy + 21, '', 'Sweeper');
            if (lay.lab) label(lay.lab, lay.lab.hx + 20, lay.lab.hy + 38, 'Laboratory', 'Laboratory: a helper tests an issue');
            if (lay.barn) {
                const n = lay.barn.merged.length;
                const inside = lay.barn.inside;
                label(
                    lay.barn,
                    lay.barn.hx + 26 * BARN_SCALE,
                    lay.barn.hy + 44 * BARN_SCALE + 2,
                    `Barn <small>${inside} inside · ${n} merged</small>`,
                    `Barn: ${inside} animal${inside === 1 ? '' : 's'} inside, ${n} pull request${n === 1 ? '' : 's'} of yours merged this sprint`,
                );
            }
            if (lay.museum) {
                const n = lay.museum.crystals.length;
                label(
                    lay.museum,
                    lay.museum.hx + 24,
                    lay.museum.hy + 50,
                    'Crystal museum',
                    `Crystal museum: ${n} crystal${n === 1 ? '' : 's'}, one for every season gone by (the newest three on show)`,
                );
            }
            if (lay.tower) {
                const time = st.world?.standupTime;
                label(
                    lay.tower,
                    lay.tower.hx + 16,
                    lay.tower.hy + 70,
                    `Stand-up${time ? ` ${esc(time)}` : ''}`,
                    'Clock tower: your stand-up',
                );
            }
            if (lay.mayor) {
                const n = mayorBoard()?.mine.length ?? 0;
                label(
                    lay.mayor,
                    lay.mayor.hx + 22,
                    lay.mayor.hy + 50,
                    `Mayor${n ? ` · ${n} to do` : ''}`,
                    "Mayor's house: what is up to you, and a helper sent from there",
                );
            }
            for (const it of lay.houses) {
                const stage = STAGES.find(([key]) => key === it.status)?.[1] ?? it.statusName;
                label(
                    it,
                    it.hx + 26,
                    it.hy + 48,
                    `<i class="sd" style="--sc:${STAGE_COLOR[it.status]}"></i>${esc(it.key.split('-').pop())}${it.owner ? avatar(lay, it.owner) : ''}`,
                    `${it.key}, ${stage}: ${it.title}`,
                );
            }
            for (const project of lay.projectHouses) {
                label(
                    project,
                    project.hx + 26,
                    project.hy + 48,
                    `<i class="sd" style="--sc:${lay.people.me.color}"></i>${esc(project.name)}`,
                    `${project.name}, private project`,
                );
            }
            const animals = [...lay.shelter, ...lay.farm].filter(p => p.place !== 'leaving');
            const perKey = new Map<string, number>();
            for (const pr of animals) if (pr.key) perKey.set(pr.key, (perKey.get(pr.key) ?? 0) + 1);
            for (const pr of animals) {
                // The issue's number when the branch names one, as on the houses; else the pull request's, with a #.
                // When more of them share an issue, the pull request's number too, to tell them apart.
                const name = pr.key
                    ? `${esc(pr.key.split('-').pop())}${(perKey.get(pr.key) ?? 0) > 1 ? ` <small>#${pr.num}</small>` : ''}`
                    : `#${pr.num}`;
                label(
                    pr,
                    pr.bx + 7,
                    pr.by + 13,
                    `<i class="sd" style="--sc:${pr.draft ? '#8e9886' : MOODS[pr.mood].color}"></i>${name}${pr.author === 'me' ? '' : avatar(lay, pr.author)}`,
                    `${pr.key ? `${pr.key}, ` : ''}${pr.short} #${pr.num}: ${prMoodLabel(pr)}`,
                );
            }
        },
        sync() {
            const sel = selected();
            const bundle = shownBundle();
            for (const [obj, el] of labels) {
                // A shown bundle marks its houses and flats and fades the other ones (ADR 0064).
                const inBundle =
                    obj.kind === 'issue'
                        ? bundled(obj.key)
                        : obj.kind === 'flat'
                          ? obj.floors.some(f => bundled(f.key))
                          : obj.kind === 'site'
                            ? obj.name === st.bundleShown
                            : null;
                el.classList.toggle('bundled', !!bundle && inBundle === true);
                el.classList.toggle('faded', !!bundle && inBundle === false);
                el.classList.toggle('sel', obj === sel);
                if (obj.kind === 'generator') {
                    el.hidden = !generatorShown();
                    const envs = st.generator?.environments ?? [];
                    const up = envs.filter(e => e.state === 'up').length;
                    const text = st.generator?.busy ? 'Generator: waking up' : `Generator ${up}/${envs.length}`;
                    if (el.textContent !== text) {
                        el.textContent = text;
                        el.title = `Generator: ${up} of ${envs.length} docker environments up`;
                        el.setAttribute('aria-label', el.title);
                    }
                }
                if (obj.kind === 'sweeper') {
                    el.hidden = !sweeperShown();
                    const loose = st.sweeper ? sweepRows(st.sweeper) : [];
                    const bytes = sweepBytes(loose);
                    const busy = st.sweeper?.sweeping;
                    const text = busy ? `Sweeping ${busy.done}/${busy.total}` : `Sweeper${bytes ? `: ${gigabytes(bytes)}` : ''}`;
                    if (el.textContent !== text) {
                        el.textContent = text;
                        el.title = `Sweeper: ${loose.length} thing${loose.length === 1 ? '' : 's'} can go`;
                        el.setAttribute('aria-label', el.title);
                    }
                }
                if (obj.kind === 'issue') el.classList.toggle('me', obj.owner === 'me');
            }
        },
    };
}
