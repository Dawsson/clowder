import Nothing from "../empty.svelte";
import ContextMenuTrigger from "./context-menu-trigger.svelte";
import Root from "./root.svelte";
import Trigger from "./trigger.svelte";

// Stands in for shards-ui's menu, context menu and tooltip, which the story never opens: roots and
// providers render their children, triggers their closed element, and every popup part nothing.

const menuPopup = {
    Arrow: Nothing,
    Backdrop: Nothing,
    CheckboxItem: Nothing,
    CheckboxItemIndicator: Nothing,
    Group: Nothing,
    GroupLabel: Nothing,
    Item: Nothing,
    LinkItem: Nothing,
    Popup: Nothing,
    Portal: Nothing,
    Positioner: Nothing,
    RadioGroup: Nothing,
    RadioItem: Nothing,
    RadioItemIndicator: Nothing,
    Separator: Nothing,
    SubmenuRoot: Nothing,
    SubmenuTrigger: Nothing,
    Viewport: Nothing,
};

export const Menu = { ...menuPopup, Root, Trigger };

export const ContextMenu = { ...menuPopup, Root, Trigger: ContextMenuTrigger };

export const Tooltip = {
    Arrow: Nothing,
    Popup: Nothing,
    Portal: Nothing,
    Positioner: Nothing,
    Viewport: Nothing,
    Provider: Root,
    Root,
    Trigger,
};
