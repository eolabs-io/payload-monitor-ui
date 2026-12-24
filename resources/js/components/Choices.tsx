import { Link } from '@inertiajs/react';

interface Props {
    label: string;
    choices: { value: string; label: string }[];
    chosen: string;
    address: (value: string) => string;
}

export default function Choices({ label, choices, chosen, address }: Props) {
    return (
        <div role="group" aria-label={label} className="flex rounded-md border border-line bg-surface p-0.5">
            {choices.map((choice) => (
                <Link
                    key={choice.value}
                    href={address(choice.value)}
                    preserveScroll
                    preserveState
                    aria-current={choice.value === chosen ? 'true' : undefined}
                    className="rounded px-3 py-1 text-muted aria-[current]:bg-ink aria-[current]:text-page"
                >
                    {choice.label}
                </Link>
            ))}
        </div>
    );
}
