interface Props {
    name: string;
    current: 'step' | 'true' | undefined;
    /** How much of the bar above the name is filled, from 0 to 1. */
    filled: number;
    onClick: () => void;
}

/** One of a row of names to choose from, each under a bar. */
export default function BarButton({ name, current, filled, onClick }: Props) {
    return (
        <button
            type="button"
            aria-current={current}
            onClick={onClick}
            className={`cursor-pointer py-2 text-left text-sm ${current ? 'font-semibold' : 'text-muted hover:text-ink'}`}
        >
            <span className="mb-1.5 block h-1 overflow-hidden rounded-full bg-grid">
                <span className="block h-full bg-ink" style={{ width: `${filled * 100}%` }} />
            </span>
            {name}
        </button>
    );
}
