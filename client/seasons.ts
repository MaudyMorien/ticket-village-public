// The colours of the ground and the trees per season.
import type { Season } from './clock.js';

export interface GroundLook {
    /** The ground: open land, the meadows of the pens and the island, and inside the villages. */
    open: string;
    meadow: string;
    village: string;
    /** Darker and lighter patches. */
    patches: [string, string];
    blades: [string, string];
    tip: string;
    tufts: [string, string];
    tuftTip: string;
    /** How many blades per tile; in the snow only a few poke through. */
    blades_per_tile: number;
    /** Little things on the ground: flowers, fallen leaves or sparkles in the snow, and how often. */
    dots: string[];
    dotChance: number;
    /** Whether a dot is a flower (with a stem and a heart) or something that lies flat. */
    flowers: boolean;
}

export interface TreeLook {
    rim: string;
    leaves: string;
    light: string;
    shade: string;
    speckle: string;
    /** Blossom in spring, snow in winter. */
    topping: string | null;
}

export const GROUND: Record<Season, GroundLook> = {
    spring: {
        open: '#86c262',
        meadow: '#9bd472',
        village: '#8fca6a',
        patches: ['rgba(40,90,20,.07)', 'rgba(255,255,210,.08)'],
        blades: ['#62a648', '#70b052'],
        tip: '#c4e89a',
        tufts: ['#559a3c', '#62a648'],
        tuftTip: '#c4e89a',
        blades_per_tile: 7,
        // Soft pastels.
        dots: ['#f6b8cb', '#ffffff', '#f6e68a', '#c8b4f2', '#a8d4f2', '#f6b8cb'],
        dotChance: 0.12,
        flowers: true,
    },
    summer: {
        open: '#7bb35a',
        meadow: '#93c96a',
        village: '#86bd62',
        patches: ['rgba(40,80,20,.07)', 'rgba(255,255,200,.06)'],
        blades: ['#5f9a43', '#6aa24b'],
        tip: '#a6d47f',
        tufts: ['#4f8a38', '#5e9341'],
        tuftTip: '#b4dc8a',
        blades_per_tile: 7,
        // Bright summer colours.
        dots: ['#f05a6e', '#ffffff', '#f3d33c', '#b48ae8', '#ff9ac0', '#6fb6f0'],
        dotChance: 0.08,
        flowers: true,
    },
    autumn: {
        open: '#b8ab5a',
        meadow: '#c4b866',
        village: '#bdb060',
        patches: ['rgba(110,70,20,.09)', 'rgba(255,230,160,.09)'],
        blades: ['#958a3e', '#a6963f'],
        tip: '#d2b25a',
        tufts: ['#7a7634', '#8a8238'],
        tuftTip: '#d8b860',
        blades_per_tile: 6,
        dots: ['#d9662b', '#c0412b', '#e8a33a', '#9a5a2a', '#e0c040'],
        dotChance: 0.22,
        flowers: false,
    },
    winter: {
        open: '#e3eaf0',
        meadow: '#eaf0f4',
        village: '#e6edf2',
        patches: ['rgba(110,140,185,.09)', 'rgba(255,255,255,.35)'],
        blades: ['#9aab9c', '#a8b8a6'],
        tip: '#ffffff',
        tufts: ['#8fa092', '#9aab9c'],
        tuftTip: '#ffffff',
        blades_per_tile: 2,
        dots: ['#ffffff', '#cfe0ef'],
        dotChance: 0.18,
        flowers: false,
    },
};

export const TREES: Record<Season, TreeLook> = {
    spring: { rim: '#2f6a2c', leaves: '#4a8a40', light: '#67ad55', shade: '#3a7a35', speckle: '#9fd67c', topping: '#f6c2d2' },
    summer: { rim: '#2a5f28', leaves: '#3e7a37', light: '#55974a', shade: '#34702f', speckle: '#7bbf5f', topping: null },
    autumn: { rim: '#7a3a1c', leaves: '#c2602a', light: '#e8963a', shade: '#a14a22', speckle: '#f2c255', topping: null },
    winter: { rim: '#24473a', leaves: '#2f5a48', light: '#3f6e5a', shade: '#284c3e', speckle: '#5a8a74', topping: '#f4f8fb' },
};
