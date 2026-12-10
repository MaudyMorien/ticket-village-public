import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { freemem, totalmem } from 'node:os';
import type { MemoryGauge } from '../application/ports.js';

const FRESH_FOR = 3000;

/**
 * Free memory as the operating system sees it. On macOS that is `kern.memorystatus_level`, the percentage
 * macOS itself uses for memory pressure (free pages alone say little there, because macOS fills memory with
 * cache). On Linux it is MemAvailable from /proc/meminfo; elsewhere Node's free memory. Read at most every
 * few seconds.
 */
export class SystemMemoryGauge implements MemoryGauge {
    private readonly platform: NodeJS.Platform;
    private cached: { at: number; value: number | null } | null = null;

    constructor(platform: NodeJS.Platform = process.platform) {
        this.platform = platform;
    }

    freePercent(): number | null {
        const now = Date.now();
        if (this.cached && now - this.cached.at < FRESH_FOR) return this.cached.value;
        const value = this.read();
        this.cached = { at: now, value };
        return value;
    }

    private read(): number | null {
        try {
            if (this.platform === 'darwin') {
                return parseMemoryStatusLevel(
                    spawnSync('sysctl', ['-n', 'kern.memorystatus_level'], { encoding: 'utf8', timeout: 2000 }).stdout,
                );
            }
            if (this.platform === 'linux') return parseMemInfo(readFileSync('/proc/meminfo', 'utf8'));
            return Math.round((freemem() / totalmem()) * 100);
        } catch {
            return null;
        }
    }
}

/** The output of `sysctl -n kern.memorystatus_level`: a whole percentage. */
export function parseMemoryStatusLevel(output: string): number | null {
    const value = Number(output.trim());
    return output.trim() && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

/** MemAvailable out of MemTotal from /proc/meminfo, in whole percents. */
export function parseMemInfo(text: string): number | null {
    const field = (name: string): number | null => {
        const match = text.match(new RegExp(`^${name}:\\s+(\\d+)`, 'm'));
        return match ? Number(match[1]) : null;
    };
    const total = field('MemTotal');
    const available = field('MemAvailable');
    return total && available !== null ? Math.round((available / total) * 100) : null;
}
