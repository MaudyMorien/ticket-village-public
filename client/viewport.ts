// Zoom, pan and hit testing on the map.
// Zoom: the − and + buttons, pinch on a trackpad, Ctrl/Cmd + scroll, or the - and = keys.
// Plain scrolling (and dragging with the mouse) moves around the map in every direction.
import { byId } from './dom.js';
import { H, PLOT_W, T, W } from './map.js';
import type { Camera } from './render.js';
import { generatorShown, prefs, sweeperShown, rectOf, reduceMotion, type Selectable, st } from './state.js';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 6;
// Stored under a new name, so everyone starts at the new, bigger first zoom once.
const ZOOM_PREF = 'zoom.v2';

export interface Viewport {
    /** Sets the zoom again for the current map and window size. */
    refit(): void;
    /** Selects a thing and scrolls it into the middle. */
    focus(obj: Selectable | null | undefined): void;
    /** True right after a drag, so the click that ends it doesn't select anything. */
    dragged(): boolean;
    /** The part of the map in view, for the renderer. */
    camera(): Camera;
}

export function createViewport(
    canvas: HTMLCanvasElement,
    deps: { open(obj: Selectable): void; redraw(): void; modalOpen(): boolean },
): Viewport {
    const vp = byId('viewport');
    const world = byId('world');
    let zoom = Number(prefs.get(ZOOM_PREF, 0)) || 0;

    // Zoom around a point on screen (the mouse) so that spot stays under the cursor.
    function setZoom(z: number, at: { x: number; y: number } | null = null): void {
        const r = vp.getBoundingClientRect();
        const ax = at ? at.x - r.left : vp.clientWidth / 2;
        const ay = at ? at.y - r.top : vp.clientHeight / 2;
        const old = zoom || 1;
        const mx = (vp.scrollLeft + ax) / (W * old);
        const my = (vp.scrollTop + ay) / (H * old);
        // Never smaller than the window: zooming out stops where the map exactly fills the width.
        const fillWidth = vp.clientWidth ? (vp.clientWidth - 2) / W : MIN_ZOOM;
        zoom = Math.max(MIN_ZOOM, fillWidth, Math.min(MAX_ZOOM, Math.round(z * 100) / 100));
        world.style.setProperty('--z', String(zoom));
        // Far away, labels shrink to the issue number; further away they hide (houses stay clickable).
        world.classList.toggle('far', zoom < 0.9);
        world.classList.toggle('very-far', zoom < 0.65);
        world.style.width = `${W * zoom}px`;
        world.style.height = `${H * zoom}px`;
        vp.scrollLeft = mx * W * zoom - ax;
        vp.scrollTop = my * H * zoom - ay;
        prefs.set(ZOOM_PREF, zoom);
        deps.redraw();
    }
    // First visit: big enough to see the houses well, about one village across.
    if (!zoom) zoom = Math.max(1.5, Math.min(3, (vp.clientWidth || 1200) / ((PLOT_W + 4) * T)));
    setZoom(zoom);
    byId('zoomIn').addEventListener('click', () => setZoom(zoom * 1.25));
    byId('zoomOut').addEventListener('click', () => setZoom(zoom / 1.25));
    new ResizeObserver(() => setZoom(zoom)).observe(vp);
    // With animation off, a still picture is drawn again when you scroll.
    vp.addEventListener('scroll', () => deps.redraw(), { passive: true });
    vp.addEventListener(
        'wheel',
        e => {
            // Trackpad pinches arrive as wheel events with ctrlKey set.
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            setZoom(zoom * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY });
        },
        { passive: false },
    );
    window.addEventListener('keydown', e => {
        if ((e.target as HTMLElement).closest('input, textarea, .xterm') || deps.modalOpen()) return;
        if (e.key === '=' || e.key === '+') setZoom(zoom * 1.25);
        if (e.key === '-') setZoom(zoom / 1.25);
        if (e.key === '0') setZoom(1);
    });

    function hitTest(e: PointerEvent | MouseEvent): Selectable | null {
        if (!st.lay) return null;
        // The canvas stays in view while the map scrolls under it.
        const r = canvas.getBoundingClientRect();
        const x = (vp.scrollLeft + e.clientX - r.left) / zoom;
        const y = (vp.scrollTop + e.clientY - r.top) / zoom;
        const inside = (rect: [number, number, number, number]): boolean => x >= rect[0] && x < rect[2] && y >= rect[1] && y < rect[3];
        return (
            [...st.helpers.values()].find(h => inside(rectOf(h))) ||
            (st.lay.tower && inside(rectOf(st.lay.tower)) ? st.lay.tower : null) ||
            (st.lay.mayor && inside(rectOf(st.lay.mayor)) ? st.lay.mayor : null) ||
            (st.lay.library && inside(rectOf(st.lay.library)) ? st.lay.library : null) ||
            (st.lay.museum && inside(rectOf(st.lay.museum)) ? st.lay.museum : null) ||
            (st.lay.barn && inside(rectOf(st.lay.barn)) ? st.lay.barn : null) ||
            (generatorShown() && st.lay.generator && inside(rectOf(st.lay.generator)) ? st.lay.generator : null) ||
            (st.lay.lab && inside(rectOf(st.lay.lab)) ? st.lay.lab : null) ||
            (sweeperShown() && st.lay.sweeper && inside(rectOf(st.lay.sweeper)) ? st.lay.sweeper : null) ||
            st.lay.booths.find(b => inside(rectOf(b))) ||
            st.lay.visitors.find(v => inside([v.hx - 5, v.hy - 18, v.hx + 5, v.hy + 3]))?.pr ||
            st.lay.decorations.find(d => inside(rectOf(d))) ||
            st.lay.flats.find(f => inside(rectOf(f))) ||
            st.lay.sites.find(site => inside(rectOf(site))) ||
            [...st.lay.shelter, ...st.lay.farm].find(p => inside(rectOf(p))) ||
            [...st.lay.houses, ...st.lay.projectHouses].find(h => x >= h.hx - 2 && x < h.hx + 78 && y >= h.hy && y < h.hy + 50) ||
            null
        );
    }

    const drag = { start: null as { x: number; y: number; sl: number; st: number } | null, moved: false };
    vp.addEventListener('pointerdown', e => {
        drag.moved = false;
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag.start = { x: e.clientX, y: e.clientY, sl: vp.scrollLeft, st: vp.scrollTop };
    });
    window.addEventListener('pointermove', e => {
        if (!drag.start) return;
        const dx = e.clientX - drag.start.x;
        const dy = e.clientY - drag.start.y;
        if (!drag.moved && Math.hypot(dx, dy) > 4) {
            drag.moved = true;
            vp.classList.add('dragging');
        }
        if (drag.moved) {
            vp.scrollLeft = drag.start.sl - dx;
            vp.scrollTop = drag.start.st - dy;
        }
    });
    window.addEventListener('pointerup', () => {
        drag.start = null;
        vp.classList.remove('dragging');
        setTimeout(() => {
            drag.moved = false;
        }, 0);
    });
    canvas.addEventListener('pointermove', e => {
        if (drag.start && drag.moved) return;
        const hit = hitTest(e);
        if (hit !== st.hover) {
            st.hover = hit;
            canvas.style.cursor = hit ? 'pointer' : '';
            deps.redraw();
        }
    });
    canvas.addEventListener('pointerleave', () => {
        st.hover = null;
        deps.redraw();
    });
    canvas.addEventListener('click', e => {
        if (drag.moved) return;
        const hit = hitTest(e);
        if (hit) deps.open(hit);
    });

    return {
        refit: () => setZoom(zoom),
        focus(obj) {
            if (!obj) return;
            deps.open(obj);
            const [x0, y0, x1, y1] = rectOf(obj);
            vp.scrollTo({
                left: ((x0 + x1) / 2) * zoom - vp.clientWidth / 2,
                top: ((y0 + y1) / 2) * zoom - vp.clientHeight / 2,
                behavior: reduceMotion ? 'auto' : 'smooth',
            });
        },
        dragged: () => drag.moved,
        camera: () => ({
            zoom,
            left: vp.scrollLeft,
            top: vp.scrollTop,
            width: Math.min(vp.clientWidth, W * zoom),
            height: Math.min(vp.clientHeight, H * zoom),
        }),
    };
}
