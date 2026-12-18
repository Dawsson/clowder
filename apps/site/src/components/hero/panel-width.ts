// Stands in for the canvas panel's width settings (apps/web/src/lib/components/canvas/panel/panel-width.ts):
// the hero's canvas is narrower than any real window, so its panel docks at a third of it.
export {
    fullPanelGap,
    panelCloseOvershoot,
    panelSnapSlack,
    savePanelWidth,
    type PanelWidth,
} from "../../../../web/src/lib/components/canvas/panel/panel-width";

export const minPanelWidth = 400;

export function readPanelWidth() {
    return minPanelWidth;
}
