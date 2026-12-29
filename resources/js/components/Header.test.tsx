import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import Header from './Header';

const navOf = (current: 'overview' | 'demonstration') =>
    renderToStaticMarkup(<Header user={null} device="SF1" current={current} />).split('</nav>')[0];
const linksOf = (html: string) =>
    Array.from(html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)/g), ([, path, label]) => [label, path]);

it('leads from the overview to the device, then to the live pages', () => {
    expect(linksOf(navOf('overview'))).toEqual([
        ['Overview', '/?device=SF1'],
        ['Design', '/design?device=SF1'],
        ['Demo', '/demonstration?device=SF1'],
        ['Instruments', '/instruments?device=SF1'],
        ['Readings', '/readings?device=SF1'],
        ['Commands', '/commands?device=SF1'],
        ['Go / no-go', '/readiness?device=SF1'],
    ]);
});

it('keeps the design and the demo in a closed menu named Device', () => {
    const [, button, menu] = navOf('overview').match(/<button([^>]*)>Device.*?<\/button>(<ul.*?<\/ul>)/) ?? [];

    expect(button).toContain('aria-expanded="false"');
    expect(menu).toMatch(/^<ul[^>]* hidden=""/);
    expect(linksOf(menu).map(([label]) => label)).toEqual(['Design', 'Demo']);
});

it('marks the page that is open, and the menu it is in', () => {
    const marked = (html: string) =>
        Array.from(html.matchAll(/aria-current="(\w+)"[^>]*>([^<]*)/g), ([, how, label]) => [label, how]);

    expect(marked(navOf('overview'))).toEqual([['Overview', 'page']]);
    expect(marked(navOf('demonstration'))).toEqual([
        ['Device', 'true'],
        ['Demo', 'page'],
    ]);
});
