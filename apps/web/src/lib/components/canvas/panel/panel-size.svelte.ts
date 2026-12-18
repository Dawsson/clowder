import { prefersReducedMotion, Tween } from "svelte/motion";
import { clamp, createCubicBezier, giveWidth, roundToDevicePixel } from "./panel-resize-math";
import {
    fullPanelGap,
    minPanelWidth,
    panelCloseOvershoot,
    panelSnapSlack,
    readPanelWidth,
    savePanelWidth,
    type PanelWidth,
} from "./panel-width";

// Keeps the grip clear of the panel's rounded corner.
const gripInset = 24;

// A touch may be the start of a scroll, so the grip waits this long before it reacts.
const touchPressDelay = 100;

const closeAt = minPanelWidth - panelCloseOvershoot;

// The panel never lays out narrower than this; closing slides it out of the canvas instead.
const minLayoutWidth = giveWidth(closeAt, minPanelWidth);

/**
 * How wide the canvas's docked details panel is: Railway's stepped defaults, the width the user
 * dragged it to, or the whole canvas. Create it while a component initialises.
 */
export class PanelSize {
    /** Bound to the canvas element's width. */
    canvasWidth = $state(0);

    /** Bound to the canvas element. */
    canvasElement = $state<HTMLDivElement>();

    /** The pointer holds the divider, whether or not it has moved yet. */
    held = $state(false);

    pressed = $state(false);

    /** Where the pointer is along the divider, for the grip to follow. */
    gripY = $state<number>();

    private dragging = $state(false);

    // The width the pointer asks for while dragging.
    private proposed = $state(0);

    private dragFull = $state(false);

    // Dragged shut. Stays set while the panel leaves, so it doesn't flash back at its saved width.
    private closed = $state(false);

    // The width the user dragged the panel to, kept in a cookie.
    private chosen = $state<PanelWidth | undefined>(readPanelWidth());

    // Snaps animate this distance to the new width, so the edge keeps following the pointer meanwhile.
    private offset = new Tween(0, { duration: 240, easing: createCubicBezier(0.32, 0.72, 0, 1) });

    private startX = 0;
    private startWidth = 0;
    private pressTimer: ReturnType<typeof setTimeout> | undefined;

    // Narrow screens hide the graph and give the panel the whole canvas.
    narrow = $derived(this.canvasWidth < 900);

    full = $derived(this.narrow || (this.dragging ? this.dragFull : this.chosen === "full"));

    // Wider canvases step the docked panel up to a fixed width, as Railway does: 70% to 1150px, then 904, 1008 and 1184px.
    private defaultWidth = $derived.by(() => {
        if (this.canvasWidth < 1150) return Math.round(this.canvasWidth * 0.7);

        if (this.canvasWidth < 1400) return 904;

        if (this.canvasWidth < 1700) return 1008;

        return 1184;
    });

    // Where the edge belongs once any snap has finished.
    private target = $derived.by(() => {
        if (this.closed) return 0;

        if (this.full) return this.canvasWidth;

        if (this.dragging)
            return this.proposed < minPanelWidth
                ? giveWidth(this.proposed, minPanelWidth)
                : this.proposed;

        // A width saved on a wider window still leaves some canvas beside the panel.
        return clamp(
            this.chosen === "full" || !this.chosen ? this.defaultWidth : this.chosen,
            minPanelWidth,
            this.canvasWidth - fullPanelGap,
        );
    });

    /** How much of the canvas the panel covers: where its left edge is, from the right. */
    edge = $derived(clamp(this.target + this.offset.current, 0, this.canvasWidth));

    /** The width the panel lays out at. */
    width = $derived(this.narrow ? this.canvasWidth : Math.max(this.edge, minLayoutWidth));

    cursor = $derived.by(() => {
        if (this.closed) return "w-resize";

        return this.full ? "e-resize" : "col-resize";
    });

    /**
     * @param isOpen Whether a panel is showing.
     * @param close Called when the panel is dragged shut.
     */
    constructor(
        isOpen: () => boolean,
        private close: () => void,
    ) {
        const open = $derived(isOpen());

        $effect.pre(() => {
            if (open) this.closed = false;
        });
    }

    grab = (event: PointerEvent & { currentTarget: HTMLElement }) => {
        if (!event.isPrimary || event.button !== 0 || event.ctrlKey || this.held) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        this.startX = event.clientX;
        this.held = true;
        this.moveGrip(event);

        if (event.pointerType === "touch")
            this.pressTimer = setTimeout(() => (this.pressed = true), touchPressDelay);
        else this.pressed = true;
    };

    move = (event: PointerEvent & { currentTarget: HTMLElement }) => {
        this.moveGrip(event);

        if (!this.held || !event.isPrimary) return;

        // The panel sits on the right, so moving left widens it.
        const travel = this.startX - event.clientX;

        if (!this.dragging) {
            const threshold = event.pointerType === "touch" ? 10 : 2;

            if (Math.abs(travel) < threshold) return;

            this.startX -= Math.sign(travel) * threshold;
            this.startWidth = this.edge;
            this.proposed = this.edge;
            this.dragFull = this.full;
            this.dragging = true;
            this.pressed = true;
            void this.offset.set(0, { duration: 0 });
        }

        const from = this.edge;
        const proposed = this.startWidth + this.startX - event.clientX;
        // Leaving full screen takes a further pull, so hovering at the threshold does not flicker between the two.
        const fullAt = this.canvasWidth - fullPanelGap - (this.dragFull ? panelSnapSlack : 0);
        const full = proposed > fullAt;
        const closed = proposed < closeAt;
        const snaps = full !== this.dragFull || closed !== this.closed;

        this.proposed = proposed;
        this.dragFull = full;
        this.closed = closed;

        if (snaps) this.snapFrom(from);
    };

    release = () => {
        if (!this.held) return;

        const { closed, dragging, dragFull, proposed } = this;
        const from = this.edge;

        this.letGo();

        if (!dragging) return;

        // The saved width stays, for the next panel.
        if (closed) {
            this.close();

            return;
        }

        this.choose(dragFull ? "full" : Math.max(Math.round(proposed), minPanelWidth), from);
    };

    /** Puts the edge back where the drag started. */
    cancel = () => {
        if (!this.held) return;

        const from = this.edge;

        this.letGo();
        this.closed = false;
        this.snapFrom(from);
    };

    reset = () => this.choose(undefined, this.edge);

    handleKeydown = (event: KeyboardEvent) => {
        if (event.altKey || event.ctrlKey || event.metaKey || this.held) return;

        const step = event.shiftKey ? 48 : 12;

        if (event.key === "ArrowLeft") this.chooseByKey(this.target + step);
        else if (event.key === "ArrowRight")
            this.chooseByKey(Math.min(this.target - step, this.canvasWidth - fullPanelGap));
        else if (event.key === "Home") this.chooseByKey(minPanelWidth);
        else if (event.key === "End") this.chooseByKey(this.canvasWidth);
        else if (event.key === "Enter") this.close();
        else return;

        event.preventDefault();
    };

    private chooseByKey(width: number) {
        const full = width > this.canvasWidth - fullPanelGap;

        // Keys resize at once: a held key would restart the animation on every repeat.
        this.choose(full ? "full" : Math.max(width, minPanelWidth));
    }

    private choose(width: PanelWidth | undefined, animateFrom?: number) {
        this.chosen = width;
        savePanelWidth(width);

        if (animateFrom === undefined) void this.offset.set(0, { duration: 0 });
        else this.snapFrom(animateFrom);
    }

    private letGo() {
        clearTimeout(this.pressTimer);
        this.held = false;
        this.pressed = false;
        this.dragging = false;
    }

    private snapFrom(edge: number) {
        const distance = prefersReducedMotion.current ? 0 : edge - this.target;

        void this.offset.set(distance, { duration: 0 });

        if (distance !== 0) void this.offset.set(0);
    }

    private moveGrip(event: PointerEvent & { currentTarget: HTMLElement }) {
        // A finger covers the grip, so it stays in the middle.
        if (event.pointerType === "touch") {
            this.gripY = undefined;

            return;
        }

        const { top, height } = event.currentTarget.getBoundingClientRect();

        this.gripY = roundToDevicePixel(
            clamp(event.clientY - top, gripInset, height - gripInset),
            window.devicePixelRatio,
        );
    }
}
