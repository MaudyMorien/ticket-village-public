// The bundle picker in the bar and the card over the map with the shown bundle's issues (ADR 0064).
import { bundleRows, bundleSummary } from './bundles.js';
import { byId } from './dom.js';
import { esc } from './panel.js';
import { STAGE_COLOR } from './sprites.js';
import { changed, type Selectable, showBundle, shownBundle, st } from './state.js';

export interface BundleBar {
    render(): void;
}

export function createBundleBar(deps: { open(obj: Selectable): void; focus(obj: Selectable): void }): BundleBar {
    const pick = byId<HTMLSelectElement>('bundlePick');
    const bar = byId('bundleBar');
    pick.addEventListener('change', () => {
        showBundle(pick.value || null);
        changed();
    });
    bar.addEventListener('click', e => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-bundle-key]');
        if (b?.dataset.act === 'bundle-close') {
            showBundle(null);
            changed();
            return;
        }
        const key = b?.dataset.bundleKey;
        if (!key) return;
        const house = st.lay?.houses.find(h => h.key === key);
        const flat = st.lay?.flats.find(f => f.floors.some(floor => floor.key === key));
        const target = house ?? flat;
        if (!target) return;
        deps.focus(target);
        deps.open(target);
    });

    let shownPicker = '';
    return {
        render() {
            const names = st.bundles.map(b => b.name);
            const picker = JSON.stringify([names, st.bundleShown]);
            if (picker !== shownPicker) {
                shownPicker = picker;
                pick.hidden = false;
                pick.title = names.length ? 'Show a bundle on the map' : 'Start a bundle under Bundles in the details of a house';
                pick.innerHTML = names.length
                    ? [
                          `<option value="">Bundle: none</option>`,
                          ...names.map(n => `<option value="${esc(n)}">Bundle: ${esc(n)}</option>`),
                      ].join('')
                    : `<option value="">Bundles: start one in a house</option>`;
                pick.value = st.bundleShown ?? '';
            }
            const bundle = shownBundle();
            bar.hidden = !bundle;
            if (!bundle) return;
            const rows = bundleRows(bundle, st.world?.issues ?? []);
            bar.innerHTML = `
                <div class="bundle-head"><b>${esc(bundle.name)}</b> <span class="muted">${esc(bundleSummary(rows))}</span>
                    <button class="btn" type="button" data-act="bundle-close" data-bundle-key="" aria-label="Stop showing the bundle">Close</button></div>
                <div class="bundle-rows">${rows
                    .map(row =>
                        row.issue
                            ? `<button type="button" class="bundle-row" data-bundle-key="${esc(row.key)}" style="--sc:${STAGE_COLOR[row.issue.status]}" title="${esc(row.issue.title)}">
                                <b>${esc(row.key)}</b> ${esc(row.issue.statusName)}${row.issue.blockedBy?.length ? ` <span class="muted">blocked by ${esc(row.issue.blockedBy.join(', '))}</span>` : ''}
                                <small>${esc(row.issue.title)}</small></button>`
                            : `<span class="bundle-row gone"><b>${esc(row.key)}</b> not in the sprint</span>`,
                    )
                    .join('')}</div>`;
        },
    };
}
