import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { whenLeft } from '../lib/menu';

interface Props {
    label: string;
    /** Whether the open page is in this menu. */
    current: boolean;
    className: string;
    /** List items. */
    children: ReactNode;
}

/** Links behind a button. A click elsewhere, a chosen link, Escape or moving on with Tab closes it. */
export default function NavMenu({ label, current, className, children }: Props) {
    const [open, setOpen] = useState(false);
    const menu = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        return whenLeft(
            (target) => menu.current?.contains(target as Node) ?? false,
            (how) => {
                setOpen(false);
                if (how === 'escape') {
                    button.current?.focus();
                }
            },
        );
    }, [open]);

    return (
        <div ref={menu} className="relative">
            <button
                ref={button}
                type="button"
                aria-expanded={open}
                aria-current={current ? 'true' : undefined}
                onClick={() => setOpen(!open)}
                className={`cursor-pointer ${className}`}
            >
                {label}
                <svg viewBox="0 0 10 6" className="ml-1.5 inline-block w-2.5" fill="none" aria-hidden="true">
                    <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth={1.5} />
                </svg>
            </button>
            <ul
                hidden={!open}
                onClick={() => setOpen(false)}
                className="absolute top-full left-0 z-10 mt-1 min-w-36 rounded-md border border-line bg-surface p-1 shadow-lg"
            >
                {children}
            </ul>
        </div>
    );
}
