import { describe, expect, it } from 'vite-plus/test';

import { assembliesFor, factsOf, problemName, restartCause } from './device';
import type { Status } from './device';
import { chartsFor } from './readings';

const base = { id: 'SF1-8f3a21c4-1', utc_ms: 1 };

describe('assembliesFor', () => {
    it('places every known measurement in exactly one assembly', () => {
        const placed = assembliesFor(null).flatMap(({ measurements }) => measurements.map(({ name }) => name));
        const known = chartsFor([]).flatMap(({ series }) => series.map(({ name }) => name));
        expect(placed.sort()).toEqual(known.sort());
    });

    it('describes a measurement by its tag, unit and axis', () => {
        const [board, , motion, recorder] = assembliesFor(base);
        expect(board.measurements).toEqual([
            { name: 'TT-101_degC', tag: 'TT-101', title: 'Temperature', label: 'Board', unit: '°C', decimals: 2 },
        ]);
        expect(motion.measurements[1]).toMatchObject({ tag: 'VT-105Y', title: 'Acceleration', label: 'Y' });
        expect(recorder.measurements).toEqual([]);
    });

    it('has the light and chip power sensors as assemblies of their own', () => {
        const [light, power] = assembliesFor(null).slice(4);
        expect(light).toMatchObject({ id: 'A5', title: 'Light' });
        expect(light.measurements).toHaveLength(13);
        expect(power).toMatchObject({ id: 'A6', title: 'Chip power' });
        expect(power.measurements.map(({ tag, unit }) => `${tag} ${unit}`)).toEqual([
            'ET-110 V',
            'IT-111 A',
            'JT-112 W',
        ]);
    });

    it('lists readings from newer firmware by themselves', () => {
        const extra = assembliesFor({ ...base, 'LT-109_mm': 4 }).at(-1);
        expect(extra).toMatchObject({ id: 'New', measurements: [{ name: 'LT-109_mm', unit: 'mm' }] });
    });
});

describe('problemName', () => {
    it('says what an instrument measures, so that its tag means something', () => {
        expect(problemName('XT-107')).toBe('XT-107 magnetic field');
        expect(problemName('TT-102')).toBe('TT-102 temperature');
        expect(problemName('UR-108')).toBe('UR-108 recorder');
        expect(problemName('clock')).toBe('clock not synced in the last hour');
        expect(problemName('LT-113')).toBe('LT-113');
    });
});

describe('factsOf', () => {
    const status: Status = {
        state: 'ok',
        problems: [],
        network: 'wired',
        uptime_s: 1043,
        clock_age_s: 42,
        waiting: 12,
        lost: 0,
        sample_interval_s: 1,
        send_interval_s: 10,
    };

    it('puts the board’s status in words', () => {
        expect(factsOf(status)).toEqual([
            { name: 'Network', value: 'Wired' },
            { name: 'Running for', value: '17 min' },
            { name: 'Clock synced', value: '42 s ago' },
            { name: 'Takes a sample', value: 'Every 1 s' },
            { name: 'Sends', value: 'Every 10 s' },
            { name: 'Waiting to be sent', value: '12 readings' },
            { name: 'Lost since power-up', value: '0 readings' },
        ]);
    });

    it('names the other networks, a clock never set, and what the board left out', () => {
        const facts = factsOf({ ...status, network: 'wifi', clock_age_s: null, waiting: 1, lost: undefined });
        expect(facts.map(({ value }) => value)).toEqual([
            'Wi-Fi, the backup',
            '17 min',
            'Never',
            'Every 1 s',
            'Every 10 s',
            '1 reading',
            '–',
        ]);
        expect(factsOf({ ...status, network: 'none', uptime_s: undefined, clock_age_s: undefined })).toMatchObject([
            { value: 'None' },
            { value: '–' },
            { value: '–' },
            {},
            {},
            {},
            {},
        ]);
    });
});

describe('restartCause', () => {
    it('names every cause the chip recorded', () => {
        expect(restartCause(4)).toBe('watchdog');
        expect(restartCause(1 + 64)).toBe('software, reset line');
        expect(restartCause(127)).toBe(
            'software, processor lockup, watchdog, debugger, code watchdog, tamper response, reset line',
        );
    });

    it('says when there is none, or none was reported', () => {
        expect(restartCause(0)).toBe('none recorded');
        expect(restartCause(null)).toBe('not reported');
        expect(restartCause(undefined)).toBe('not reported');
    });
});
