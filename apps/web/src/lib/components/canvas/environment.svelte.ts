import { useQueryState } from "nuqs-svelte";

/**
 * The project environment the canvas shows, from `?env=`. Without it the API reads production,
 * which has the project's id, so pass `environment.current ?? undefined` along.
 */
export const useEnvironment = () => useQueryState("env");
