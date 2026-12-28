import { renderToString } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { CHAPTERS } from '../lib/tour';
import Tour from './Tour';
import TourLabels from './TourLabels';
import TourSteps from './TourSteps';

it('says what it is and offers its chapters before the 3D model has loaded', () => {
    const page = renderToString(<Tour />);

    expect(page).toContain('Inside the payload monitor');
    expect(page).toContain('Loading the 3D model');
    CHAPTERS.forEach(({ name }) => expect(page).toContain(`</span></span>${name}</button>`));
    expect(page).toContain('0 of 15');
    expect(page).toContain('Pause');
});

const count = (page: string, text: string) => page.split(text).length - 1;

it('marks the step that the tour is showing, and the way there', () => {
    const page = renderToString(<TourSteps current={1} time={0} />);

    expect(count(page, 'color-mix')).toBe(1);
    // The box, the line into it and the dot on that line.
    expect(count(page, 'stroke="var(--series-1)"')).toBe(2);
    expect(count(page, 'fill="var(--series-1)"')).toBe(1);
    expect(page).not.toContain('var(--series-2)');
});

it('starts with only the first step marked', () => {
    const page = renderToString(<TourSteps current={0} time={0} />);

    expect(count(page, 'color-mix')).toBe(1);
    expect(count(page, 'stroke="var(--series-1)"')).toBe(1);
    expect(page).not.toContain('<circle');
});

it('draws each line from one step to the next', () => {
    const page = renderToString(<TourSteps current={null} time={0} />);

    // Boxes are 196 wide and 258 apart.
    ['M197 54H259', 'M455 54H517', 'M713 54H775'].forEach((line) => expect(page).toContain(line));
    [1, 259, 517, 775].forEach((x) => expect(page).toContain(`<rect x="${x}" y="10" width="196" height="88"`));
});

it('shows commands coming back once the network is reached', () => {
    expect(renderToString(<TourSteps current={3} time={0} />)).toContain('fill="var(--series-2)"');

    const whole = renderToString(<TourSteps current={null} time={0} />);
    expect(whole).toContain('fill="var(--series-2)"');
    expect(count(whole, 'color-mix')).toBe(4);
});

it('names the parts where there is room, and otherwise only numbers them', () => {
    const pointers = [{ part: 'cpu' as const, x: 0.5, y: 0.5, opacity: 1 }];
    const wide = renderToString(<TourLabels pointers={pointers} width={1000} />);
    expect(wide).toContain('U6');
    expect(wide).toContain('Main chip');
    expect(wide).toContain(`L500 ${2000 / 7}`);

    const narrow = renderToString(<TourLabels pointers={pointers} width={350} />);
    expect(narrow).toContain('U6');
    expect(narrow).not.toContain('Main chip');
});

it('starts a line under its own label when the label had to move', () => {
    const pointers = [
        { part: 'cpu' as const, x: 0.01, y: 0.5, opacity: 1 },
        { part: 'ram' as const, x: 0.02, y: 0.5, opacity: 1 },
    ];
    const page = renderToString(<TourLabels pointers={pointers} width={1000} />);

    // Labels are taken to be 150 wide until they are measured: at 12 to 162, and at 174 to 324.
    expect(page).toContain('M26 70');
    expect(page).toContain('M188 70');
});
