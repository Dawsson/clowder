// SvelteKit's `$app/state` for the dashboard components the hero renders: one reactive page the
// story moves between the project's canvas and metrics routes, like following its sidebar links.
// Only the fields those components read; other route params stay absent.

/** The route params the dashboard's shell reads; only the project's are ever set here. */
interface RouteParams {
    projectId: string;
    deploymentId?: string;
    source?: string;
    clusterId?: string;
    connectionId?: string;
}

const params: RouteParams = { projectId: "shop" };

export const page = $state({
    url: new URL("https://clowder.run/projects/shop/canvas"),
    params,
    route: { id: "/(app)/projects/[projectId]/canvas" },
    data: { sidebarOpen: false },
});

/** Goes to a project route, as a click on the project sidebar would. */
export function visit(view: "canvas" | "metrics") {
    page.url = new URL(`https://clowder.run/projects/shop/${view}`);
    page.route.id = `/(app)/projects/[projectId]/${view}`;
}
