import { describe as group, expect, it } from 'vite-plus/test';

import { describe, firmwareInWords, outcome } from './commands';
import type { Command } from './commands';

const base: Command = { id: 'cmd-1', device: 'SF1', status: 'waiting' };

group('a command in words', () => {
    it('names everything it asks for', () => {
        const update_firmware = { version: '1.1.0', size: 1 };
        const all = { ...base, set_sample_interval_s: 5, set_send_interval_s: 20, sample_now: true, update_firmware };
        expect(describe(all)).toBe('sample every 5 s, send every 20 s, sample now, update to firmware 1.1.0');
        expect(describe({ ...base, sample_now: true })).toBe('sample now');
    });

    it('says how it went, and why an update failed', () => {
        expect(outcome(base)).toBe('◷ Waiting');
        expect(outcome({ ...base, status: 'updating' })).toBe('◷ Updating');
        expect(outcome({ ...base, status: 'installed' })).toBe('✓ Installed');
        expect(outcome({ ...base, status: 'failed', problem: 'no answer' })).toBe('✕ Failed: no answer');
    });
});

group('the firmware of a board in words', () => {
    it('gives the version, and whether the board will keep it', () => {
        const firmware = { version: '1.1.0', on_trial: false, problem: null };
        expect(firmwareInWords(firmware)).toBe('Runs firmware 1.1.0.');
        expect(firmwareInWords({ ...firmware, on_trial: true })).toBe(
            'Runs firmware 1.1.0, on trial until it reaches this server.',
        );
        expect(firmwareInWords(null)).toMatch('cannot be updated');
    });
});
