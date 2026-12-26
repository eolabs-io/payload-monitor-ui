import { describe, expect, it } from 'vite-plus/test';

import type { Status } from './device';
import { checksFor, dialsFor, lightOf, troubledAssemblies } from './instruments';

const base = { id: 'SF1-8f3a21c4-1', utc_ms: 1 };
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
const dial = (title: string, reading: object) =>
    dialsFor({ ...base, ...reading }).find((candidate) => candidate.title === title);

describe('dialsFor', () => {
    it('has a dial for each main instrument, even before any reading', () => {
        const dials = dialsFor(null);
        expect(dials.map(({ title }) => title)).toEqual([
            'Board temperature',
            'Air temperature',
            'Air pressure',
            'Humidity',
            'Acceleration',
            'Rotation',
            'Chip current',
            'Chip power',
        ]);
        expect(dials.every(({ value, share }) => value === null && share === null)).toBe(true);
    });

    it('places a value between the ends of what its sensor can measure', () => {
        expect(dial('Air temperature', { 'TT-102_degC': 22.5 })).toEqual({
            title: 'Air temperature',
            tag: 'TT-102',
            unit: '°C',
            decimals: 2,
            low: -40,
            high: 85,
            value: 22.5,
            share: 0.5,
        });
        expect(dial('Air pressure', { 'PT-103_bar': 0.3 })?.share).toBe(0);
    });

    it('stops at the ends for a value beyond them', () => {
        expect(dial('Humidity', { 'MT-104_%RH': 130 })).toMatchObject({ value: 130, share: 1 });
        expect(dial('Humidity', { 'MT-104_%RH': -5 })).toMatchObject({ value: -5, share: 0 });
    });

    it('shows the total of the three directions, only when it has them all', () => {
        const axes = { 'ST-106X_deg/s': 2, 'ST-106Y_deg/s': -3, 'ST-106Z_deg/s': 6 };
        expect(dial('Rotation', axes)).toMatchObject({ tag: 'ST-106, total', value: 7, share: 0.014 });
        expect(dial('Rotation', { ...axes, 'ST-106Z_deg/s': null })).toMatchObject({ value: null, share: null });
    });
});

describe('lightOf', () => {
    const reading = { ...base, 'AT-109_407nm_counts': 300, 'AT-109_clear_counts': 1500 };

    it('puts each band at its wavelength, with its highest value of the day', () => {
        const { bands } = lightOf(reading, { 'AT-109_407nm_counts': 400, 'AT-109_424nm_counts': 0 });
        expect(bands.map(({ nm }) => nm)).toEqual([407, 424, 450, 473, 516, 546, 560, 596, 636, 687, 748, 855]);
        expect(bands[0]).toEqual({ nm: 407, value: 300, high: 400 });
        expect(bands[1]).toEqual({ nm: 424, value: null, high: 0 });
        expect(bands[2]).toEqual({ nm: 450, value: null, high: null });
    });

    it('keeps clear light apart, as a share of its own highest value', () => {
        const share = (high?: number) =>
            lightOf(reading, high === undefined ? {} : { 'AT-109_clear_counts': high }).clear;
        expect(share(2000)).toEqual({ value: 1500, share: 0.75 });
        expect(share(0.5)).toEqual({ value: 1500, share: 1 });
        expect(share(1000)).toEqual({ value: 1500, share: 1 });
        expect(share()).toEqual({ value: 1500, share: null });
        expect(share(0)).toEqual({ value: 1500, share: null });
        expect(lightOf(null, { 'AT-109_clear_counts': 5 }).clear).toEqual({ value: null, share: null });
    });
});

describe('checksFor', () => {
    const check = (name: string, changes: Partial<Status>) =>
        checksFor({ ...status, ...changes }).find((candidate) => candidate.name === name);

    it('checks every assembly, the clock and the network', () => {
        expect(checksFor(status)).toEqual([
            { id: 'A1', name: 'Main board', result: 'ok', detail: 'OK' },
            { id: 'A2', name: 'Environment', result: 'ok', detail: 'OK' },
            { id: 'A3', name: 'Motion and magnetic field', result: 'ok', detail: 'OK' },
            { id: 'A4', name: 'Recorder', result: 'ok', detail: 'OK' },
            { id: 'A5', name: 'Light', result: 'ok', detail: 'OK' },
            { id: 'A6', name: 'Chip power', result: 'ok', detail: 'OK' },
            { id: null, name: 'Clock', result: 'ok', detail: 'Synced 42 s ago' },
            { id: null, name: 'Network', result: 'ok', detail: 'Wired' },
        ]);
    });

    it('names what does not work', () => {
        const problems = ['TT-102', 'MT-104', 'clock'];
        expect(check('Environment', { problems })).toMatchObject({
            result: 'problem',
            detail: 'Not working: TT-102 temperature, MT-104 humidity',
        });
        expect(check('Main board', { problems })).toMatchObject({ result: 'ok' });
        expect(check('Clock', { problems })).toMatchObject({
            result: 'problem',
            detail: 'Not synced in the last hour',
        });
    });

    it('does not call a clock fine that was never set or not reported', () => {
        expect(check('Clock', { clock_age_s: null })).toMatchObject({ result: 'problem', detail: 'Never synced' });
        expect(check('Clock', { clock_age_s: undefined })).toMatchObject({ result: 'unknown', detail: 'Not reported' });
    });

    it('sees no network as a problem, but not the backup', () => {
        expect(check('Network', { network: 'none' })).toMatchObject({ result: 'problem', detail: 'None' });
        expect(check('Network', { network: 'wifi' })).toMatchObject({ result: 'ok', detail: 'Wi-Fi, the backup' });
    });

    it('knows nothing about a board that is silent or missing', () => {
        const silent = checksFor({ ...status, state: 'offline', problems: ['XT-107'] });
        expect(silent).toHaveLength(8);
        expect(silent.every(({ result, detail }) => result === 'unknown' && detail === 'Not known')).toBe(true);
        expect(checksFor(null)).toEqual(silent);
    });
});

describe('troubledAssemblies', () => {
    it('lists the assemblies with a problem, not the clock or network', () => {
        expect(troubledAssemblies(checksFor({ ...status, network: 'none', problems: ['XT-107', 'clock'] }))).toEqual([
            'A3',
        ]);
    });
});
