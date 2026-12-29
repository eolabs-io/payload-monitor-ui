import { Link } from '@inertiajs/react';

interface Props {
    user: { name: string } | null;
    device: string | null;
    current: 'overview' | 'instruments' | 'readiness' | 'readings' | 'commands' | 'design' | 'demonstration';
}

const PAGES = [
    { id: 'overview', label: 'Overview', path: '/' },
    { id: 'design', label: 'Design', path: '/design' },
    { id: 'demonstration', label: 'Demonstration', path: '/demonstration' },
    { id: 'instruments', label: 'Instruments', path: '/instruments' },
    { id: 'readings', label: 'Readings', path: '/readings' },
    { id: 'commands', label: 'Commands', path: '/commands' },
    { id: 'readiness', label: 'Go / no-go', path: '/readiness' },
];

export default function Header({ user, device, current }: Props) {
    const query = device === null ? '' : `?device=${device}`;

    return (
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-6">
                <span className="text-xl font-semibold">Payload Monitor</span>
                <nav className="flex flex-wrap gap-x-4 text-sm" aria-label="Pages">
                    {PAGES.map((page) => (
                        <Link
                            key={page.id}
                            href={page.path + query}
                            aria-current={page.id === current ? 'page' : undefined}
                            className="py-1 text-muted hover:text-ink aria-[current]:border-b-2 aria-[current]:border-ink aria-[current]:text-ink"
                        >
                            {page.label}
                        </Link>
                    ))}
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
