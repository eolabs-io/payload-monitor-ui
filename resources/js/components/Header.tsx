import { Link } from '@inertiajs/react';

import NavMenu from './NavMenu';

interface Props {
    user: { name: string } | null;
    device: string | null;
    current: 'overview' | 'instruments' | 'readiness' | 'readings' | 'commands' | 'design' | 'demonstration';
}

/** What the device is and does, in a menu between the overview and the live pages. */
const DEVICE_PAGES = [
    { id: 'design', label: 'Design', path: '/design' },
    { id: 'demonstration', label: 'Demo', path: '/demonstration' },
];
const LIVE_PAGES = [
    { id: 'instruments', label: 'Instruments', path: '/instruments' },
    { id: 'readings', label: 'Readings', path: '/readings' },
    { id: 'commands', label: 'Commands', path: '/commands' },
    { id: 'readiness', label: 'Go / no-go', path: '/readiness' },
];

const TOP_ITEM =
    'py-1 text-muted hover:text-ink aria-[current]:border-b-2 aria-[current]:border-ink aria-[current]:text-ink';
const MENU_ITEM =
    'block rounded px-3 py-1.5 text-muted hover:bg-group hover:text-ink aria-[current]:font-semibold aria-[current]:text-ink';

export default function Header({ user, device, current }: Props) {
    const query = device === null ? '' : `?device=${device}`;
    const link = ({ id, label, path }: (typeof LIVE_PAGES)[number], className: string) => (
        <Link key={id} href={path + query} aria-current={id === current ? 'page' : undefined} className={className}>
            {label}
        </Link>
    );

    return (
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-6">
                <span className="text-xl font-semibold">Payload Monitor</span>
                <nav className="flex flex-wrap gap-x-4 text-sm" aria-label="Pages">
                    {link({ id: 'overview', label: 'Overview', path: '/' }, TOP_ITEM)}
                    <NavMenu
                        label="Device"
                        current={DEVICE_PAGES.some(({ id }) => id === current)}
                        className={TOP_ITEM}
                    >
                        {DEVICE_PAGES.map((page) => (
                            <li key={page.id}>{link(page, MENU_ITEM)}</li>
                        ))}
                    </NavMenu>
                    {LIVE_PAGES.map((page) => link(page, TOP_ITEM))}
                </nav>
            </div>
            <div className="flex items-center gap-4 text-sm">
                {user ? (
                    <>
                        <span className="text-muted">{user.name}</span>
                        <Link href="/logout" method="post" as="button" className="cursor-pointer underline">
                            Log out
                        </Link>
                    </>
                ) : (
                    <Link href="/login" className="underline">
                        Log in
                    </Link>
                )}
            </div>
        </header>
    );
}
