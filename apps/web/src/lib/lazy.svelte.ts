/**
 * Loads a Svelte component on demand and caches it in `$state.raw` so re-renders never flicker.
 * Call `load()` when the component is needed (typically inside `$effect`), then render
 * `{#if slot.current}` and handle `{:else if slot.error}` with `slot.retry()`.
 */
export class Lazy<T> {
    current = $state.raw<T | undefined>();
    error = $state.raw<Error | undefined>();
    private loading = false;
    private readonly loader: () => Promise<{ default: T }>;

    constructor(loader: () => Promise<{ default: T }>) {
        this.loader = loader;
    }

    load() {
        if (this.current || this.loading || this.error) return;
        this.loading = true;
        void this.loader()
            .then((mod) => {
                this.current = mod.default;
                this.error = undefined;
            })
            .catch((cause) => {
                this.error =
                    cause instanceof Error ? cause : new Error("Unable to load this view.");
            })
            .finally(() => {
                this.loading = false;
            });
    }

    retry() {
        this.error = undefined;
        this.load();
    }
}
