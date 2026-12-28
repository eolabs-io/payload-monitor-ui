declare global {
    interface Window {
        dataLayer?: IArguments[];
    }
}

/**
 * Starts Google Analytics, unless there is no measurement ID. It counts later page changes by
 * itself, from the browser's history.
 */
export function startAnalytics(measurementId: string | undefined) {
    if (!measurementId) {
        return;
    }

    const queue = (window.dataLayer ??= []);
    // Google's script skips plain arrays: only `arguments` objects count as commands.
    function gtag(..._command: unknown[]) {
        // oxlint-disable-next-line prefer-rest-params
        queue.push(arguments);
    }
    gtag('js', new Date());
    gtag('config', measurementId);

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(script);
}
