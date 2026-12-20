/**
 * Loads a Svelte component on demand and caches it in `$state.raw` so re-renders never flicker.
 * Call `load()` when the component is needed (typically inside `$effect`), then render `{#if slot.current}`.
 */
export class Lazy<T> {
    current = $state.raw<T | undefined>();
    private loading = false;
    private readonly loader: () => Promise<{ default: T }>;

    constructor(loader: () => Promise<{ default: T }>) {
        this.loader = loader;
    }

    load() {
        if (this.current || this.loading) return;
        this.loading = true;
        void this.loader()
            .then((mod) => {
                this.current = mod.default;
            })
            .catch(() => {
                this.loading = false;
            });
    }
}
