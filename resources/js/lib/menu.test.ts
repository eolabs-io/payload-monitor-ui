import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { whenLeft } from './menu';

let page: EventTarget;
const press = (key: string) => page.dispatchEvent(Object.assign(new Event('keydown'), { key }));

beforeEach(() => {
    page = new EventTarget();
    vi.stubGlobal('document', page);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it.each(['pointerdown', 'focusin'])('is left by a %s outside it, not inside it', (event) => {
    const leave = vi.fn();
    let inside = true;
    whenLeft(() => inside, leave);

    page.dispatchEvent(new Event(event));
    expect(leave).not.toHaveBeenCalled();
    inside = false;
    page.dispatchEvent(new Event(event));
    expect(leave).toHaveBeenCalledExactlyOnceWith('elsewhere');
});

it('is left by Escape and no other key', () => {
    const leave = vi.fn();
    whenLeft(() => true, leave);

    press('a');
    expect(leave).not.toHaveBeenCalled();
    press('Escape');
    expect(leave).toHaveBeenCalledExactlyOnceWith('escape');
});

it('stops watching', () => {
    const leave = vi.fn();
    whenLeft(() => false, leave)();

    page.dispatchEvent(new Event('pointerdown'));
    page.dispatchEvent(new Event('focusin'));
    press('Escape');
    expect(leave).not.toHaveBeenCalled();
});
