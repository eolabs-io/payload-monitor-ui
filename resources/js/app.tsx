import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { startAnalytics } from './lib/analytics';

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#F53003',
    },
});

if (typeof document !== 'undefined') {
    startAnalytics(import.meta.env.VITE_GA_MEASUREMENT_ID);
}

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
