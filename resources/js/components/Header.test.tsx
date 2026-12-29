import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import Header from './Header';

const linksOf = (html: string) =>
    Array.from(html.split('</nav>')[0].matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)/g), ([, path, label]) => [
        label,
        path,
    ]);

it('leads from the overview to the design and its demonstration, then to the live pages', () => {
    const html = renderToStaticMarkup(<Header user={null} device="SF1" current="demonstration" />);

    expect(linksOf(html)).toEqual([
        ['Overview', '/?device=SF1'],
        ['Design', '/design?device=SF1'],
        ['Demonstration', '/demonstration?device=SF1'],
        ['Instruments', '/instruments?device=SF1'],
        ['Readings', '/readings?device=SF1'],
        ['Commands', '/commands?device=SF1'],
        ['Go / no-go', '/readiness?device=SF1'],
    ]);
    expect(html.match(/aria-current="page"[^>]*>([^<]*)/)?.[1]).toBe('Demonstration');
});
