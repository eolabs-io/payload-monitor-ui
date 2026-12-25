import { factsOf, problemName } from '../lib/device';
import type { Status } from '../lib/device';

const STATES = { ok: '✓ OK', degraded: '! Degraded', offline: '✕ Offline' };

export default function BoardStatus({ status }: { status: Status }) {
    const { state, problems } = status;

    return (
        <div className="mt-3">
            <h4 className="text-xs text-muted">Status</h4>
            <p className={`text-xl font-semibold ${state === 'ok' ? '' : 'text-critical'}`}>{STATES[state]}</p>
            {problems.length > 0 && <p className="text-sm">Problems: {problems.map(problemName).join(', ')}</p>}
            {state === 'offline' && <p className="text-sm">The rest is how it was when last heard from.</p>}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                {factsOf(status).map(({ name, value }) => (
                    <div key={name}>
                        <dt className="text-xs text-muted">{name}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
