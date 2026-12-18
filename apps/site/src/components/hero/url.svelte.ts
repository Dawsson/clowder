// The dashboard's search params (which card is open, which tab, the add palette), kept in memory
// by the hero's nuqs adapter instead of the landing page's address bar.

export const url = $state({ search: new URLSearchParams() });

/** Sets search params the way a click in the dashboard would; null removes one. */
export function navigate(params: Record<string, string | null>) {
    const next = new URLSearchParams(url.search);

    for (const [key, value] of Object.entries(params)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
    }

    url.search = next;
}
