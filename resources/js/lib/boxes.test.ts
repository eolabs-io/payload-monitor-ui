import { describe, expect, it } from 'vite-plus/test';

import { alertFor, groupsFor } from './boxes';
import type { Status } from './device';

const reading = {
    id: 'SF1-8f3a21c4-1',
    utc_ms: 1,
    'TT-101_degC': 23.59,
    'TT-102_degC': 22.059,
    'PT-103_bar': 1.00709,
    'MT-104_%RH': 44.941,
    'VT-105X_m/s2': 2,
    'VT-105Y_m/s2': -3,
    'VT-105Z_m/s2': 6,
    'ST-106X_deg/s': 0,
    'ST-106Y_deg/s': 3,
    'ST-106Z_deg/s': 4,
    'XT-107X_uT': 20,
    'XT-107Y_uT': 20,
    'XT-107Z_uT': 10,
    'AT-109_407nm_counts': 500,
    'AT-109_855nm_counts': 400,
    'AT-109_clear_counts': 15590,
    'ET-110_V': 3.301,
    'IT-111_A': 0.179,
    'JT-112_W': 0.590879,
};
const status: Status = { state: 'ok', problems: [], network: 'wired', send_interval_s: 10 };
const noField = { 'XT-107X_uT': null, 'XT-107Y_uT': null, 'XT-107Z_uT': null };

const boxesFor = (...args: Parameters<typeof groupsFor>) => groupsFor(...args).flatMap(({ boxes }) => boxes);
const linesOf = (id: string, ...args: Parameters<typeof groupsFor>) =>
    boxesFor(...args)
        .find(({ assembly }) => assembly.id === id)
        ?.rows.map(({ label, value, unit, mood }) => [label, value, unit, mood].filter(Boolean).join(' '));

describe('groupsFor', () => {
    it('sorts all six boards into three groups, even before any reading', () => {
        const groups = groupsFor(null, null).map(({ name, boxes }) => [name, ...boxes.map(({ title }) => title)]);
        expect(groups).toEqual([
            ['Controller', 'Main board', 'Chip power'],
            ['Surroundings', 'Environment', 'Light'],
            ['Movement and storage', 'Motion', 'Recorder'],
        ]);
        expect(linesOf('A1', null, null)).toEqual(['Status –', 'Board temperature – °C', 'Network –']);
        expect(linesOf('A4', null, null)).toEqual(['Status –', 'Saves to microSD card', 'Saves Every reading']);
    });

    it('sums up each board in three lines', () => {
        expect(linesOf('A1', reading, status)).toEqual([
            'Status OK good',
            'Board temperature 23.59 °C',
            'Network Wired',
        ]);
        expect(linesOf('A6', reading, status)).toEqual(['Voltage 3.301 V', 'Current 0.1790 A', 'Power 0.591 W']);
        expect(linesOf('A2', reading, status)).toEqual([
            'Air temperature 22.06 °C',
            'Air pressure 1.0071 bar',
            'Humidity 44.9 %RH',
        ]);
        expect(linesOf('A5', reading, status)).toEqual([
            'All visible 15590.0 counts',
            'Near infrared 400.0 counts',
            'Color bands 2 of 12',
        ]);
        expect(linesOf('A4', reading, status)?.[0]).toBe('Status Working good');
    });

    it('shows the total of the three directions', () => {
        expect(linesOf('A3', reading, status)).toEqual([
            'Acceleration 7.00 m/s²',
            'Rotation 5.00 deg/s',
            'Magnetic field 30.0 µT',
        ]);
    });

    it('says which instrument gives no reading because it does not work', () => {
        const broken: Status = { ...status, state: 'degraded', problems: ['XT-107', 'UR-108'] };
        const without = { ...reading, ...noField };
        expect(linesOf('A3', without, broken)?.[2]).toBe('Magnetic field No reading bad');
        expect(linesOf('A3', without, status)?.[2]).toBe('Magnetic field – µT');
        expect(linesOf('A3', reading, broken)?.[2]).toBe('Magnetic field 30.0 µT');
        expect(linesOf('A1', reading, broken)?.[0]).toBe('Status Degraded bad');
        expect(linesOf('A4', reading, broken)?.[0]).toBe('Status Not working bad');
    });

    it('does not say how a silent board is doing', () => {
        const silent: Status = { ...status, state: 'offline', problems: ['XT-107'] };
        expect(linesOf('A1', reading, silent)).toEqual([
            'Status Offline bad',
            'Board temperature 23.59 °C',
            'Network –',
        ]);
        expect(linesOf('A3', { ...reading, ...noField }, silent)?.[2]).toBe('Magnetic field – µT');
        expect(linesOf('A4', reading, silent)?.[0]).toBe('Status –');
    });

    it('marks having no network, but not the backup', () => {
        expect(linesOf('A1', reading, { ...status, network: 'none' })?.[2]).toBe('Network None bad');
        expect(linesOf('A1', reading, { ...status, network: 'wifi' })?.[2]).toBe('Network Wi-Fi, the backup');
    });

    it('puts readings from newer firmware in a group of their own, three at most', () => {
        const newer = { ...reading, 'LT-113_mm': 4, 'LT-114_mm': 5, 'LT-115_mm': 6, 'LT-116_mm': 7 };
        const groups = groupsFor(newer, status);
        expect(groups).toHaveLength(4);
        expect(groups[3]).toMatchObject({ name: 'New', boxes: [{ title: 'Other readings' }] });
        expect(linesOf('New', newer, status)).toEqual(['LT-113 4.000 mm', 'LT-114 5.000 mm', 'LT-115 6.000 mm']);
    });
});

describe('alertFor', () => {
    const [main, power, environment, light, motion] = boxesFor(null, null).map(({ assembly }) => assembly);
    const degraded: Status = { ...status, state: 'degraded', problems: ['XT-107', 'clock'] };

    it('is silent when nothing is wrong or nothing is known', () => {
        expect(alertFor(main, status)).toBeNull();
        expect(alertFor(motion, status)).toBeNull();
        expect(alertFor(main, null)).toBeNull();
    });

    it('names every problem on the main board, and elsewhere only its own', () => {
        expect(alertFor(main, degraded)).toBe('Problems: XT-107 magnetic field, clock not synced in the last hour');
        expect(alertFor(motion, degraded)).toBe('Not working: XT-107 magnetic field');
        expect([power, environment, light].map((assembly) => alertFor(assembly, degraded))).toEqual([null, null, null]);
    });

    it('says that the values of a silent board are old', () => {
        const old = 'The board is offline. This is how it was when last heard from.';
        expect(alertFor(main, { ...degraded, state: 'offline' })).toBe(old);
        expect(alertFor(light, { ...degraded, state: 'offline' })).toBe(old);
    });
});
