import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseMemInfo, parseMemoryStatusLevel } from './system-memory-gauge.js';

describe('SystemMemoryGauge', () => {
    it("reads macOS's memory status level", () => {
        assert.equal(parseMemoryStatusLevel('47\n'), 47);
        assert.equal(parseMemoryStatusLevel(''), null);
        assert.equal(parseMemoryStatusLevel('sysctl: unknown oid'), null);
    });

    it('reads the available memory on Linux', () => {
        assert.equal(parseMemInfo('MemTotal:       16000000 kB\nMemFree:  100 kB\nMemAvailable:    4000000 kB\n'), 25);
        assert.equal(parseMemInfo('MemTotal: 16000000 kB\n'), null);
    });
});
