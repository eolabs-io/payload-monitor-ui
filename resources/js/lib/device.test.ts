import { describe, expect, it } from 'vite-plus/test';

import { assembliesFor, isLive } from './device';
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

describe('isLive', () => {
    it('counts a board as live for a minute after it was heard', () => {
        expect(isLive(59_999)).toBe(true);
        expect(isLive(60_000)).toBe(false);
    });
});
