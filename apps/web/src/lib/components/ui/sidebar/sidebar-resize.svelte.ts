import { prefersReducedMotion } from "svelte/motion";
import {
    SIDEBAR_COLLAPSE_WIDTH,
    SIDEBAR_DEFAULT_WIDTH,
    SIDEBAR_HIT_COARSE,
    SIDEBAR_HIT_FINE,
    SIDEBAR_MAIN_MIN_WIDTH,
    SIDEBAR_MAX_WIDTH,
    SIDEBAR_MIN_WIDTH,
    SIDEBAR_RAIL_WIDTH,
    SIDEBAR_SNAP_EASING,
    clamp,
    nextKeyboardWidth,
    roundToDevicePixel,
    sidebarGiveWidth,
} from "./sidebar-resize-math";

const SNAP_DURATION = 240;

const TOUCH_DRAG_THRESHOLD = 10;

const MOUSE_DRAG_THRESHOLD = 2;

const TOUCH_PRESS_DELAY = 100;

const GRIP_EDGE_INSET = 8;

type LastPointer = {
    x: number;
    y: number;
    pointerType: string;
};

/**
 * The resizable sidebar's width and pointer/keyboard state: two widths (the
 * user's chosen width and the fitted width on screen), drag hysteresis around
 * the minimum, and an offset that lets snap animations share control with the
 * pointer.
 */
export class SidebarResize {
    ready = $state(false);
    collapsed = $state(false);
    chosen = $state(SIDEBAR_DEFAULT_WIDTH);
    measured = $state(false);
    containerWidth = $state(0);
    mainMin = $state(SIDEBAR_MAIN_MIN_WIDTH);
    hitWidth = $state(SIDEBAR_HIT_FINE);
    animationOffset = $state(0);
    pointerDown = $state(false);
    dragging = $state(false);
    dragCollapsed = $state(false);
    proposed = $state(SIDEBAR_DEFAULT_WIDTH);
    pressed = $state(false);
    hovering = $state(false);
    gripY = $state<number | null>(null);

    effectiveCollapsed = $derived(this.dragging ? this.dragCollapsed : this.collapsed);
    noRoom = $derived(this.measured && this.availableWidth() <= 0);
    inert = $derived(this.noRoom);
    widthOnScreen = $derived(this.computeWidthOnScreen());
    ariaNow = $derived(this.computeAriaNow());
    ariaValueText = $derived(
        this.effectiveCollapsed || this.noRoom ? "Collapsed" : `${this.ariaNow} pixels`,
    );
    lineHidden = $derived(this.widthOnScreen < this.hitWidth / 2);
    showGrip = $derived(this.hovering || this.pressed || this.dragging);
    cursor = $derived(this.computeCursor());

    private initialWidth = SIDEBAR_DEFAULT_WIDTH;
    private startWidth = 0;
    private startX = 0;
    private anchorX = 0;
    private activePointerId: number | null = null;
    private wasCollapsed = false;
    private dragPointerType: "touch" | "other" = "other";
    private pressTimer: ReturnType<typeof setTimeout> | undefined;
    private animationFrame: number | undefined;
    private animationStart = 0;
    private animationFrom = 0;
    private handleElement: HTMLElement | undefined;
    private lastPointer: LastPointer | undefined;

    constructor(
        initialCollapsed: boolean,
        private onOpenChange: (open: boolean) => void,
    ) {
        this.collapsed = initialCollapsed;
    }

    attach = (element: HTMLElement) => {
        if (!this.ready) {
            const styles = getComputedStyle(element);
            const widthValue = Number.parseFloat(styles.getPropertyValue("--rsb-width"));

            if (Number.isFinite(widthValue) && widthValue > 0) {
                const initial = clamp(widthValue, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH);
                this.chosen = Math.round(initial);
                this.initialWidth = this.chosen;
            }

            const mainMin = Number.parseFloat(styles.getPropertyValue("--rsb-main-min"));

            if (Number.isFinite(mainMin) && mainMin > 0) this.mainMin = mainMin;
        }

        const coarse = window.matchMedia("(pointer: coarse)");

        const updateHitWidth = () => {
            this.hitWidth = coarse.matches ? SIDEBAR_HIT_COARSE : SIDEBAR_HIT_FINE;
        };

        updateHitWidth();
        coarse.addEventListener("change", updateHitWidth);

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                this.containerWidth = Math.floor(entry.contentRect.width);
                this.measured = true;
            }
        });

        observer.observe(element);

        this.ready = true;

        return () => {
            observer.disconnect();
            coarse.removeEventListener("change", updateHitWidth);
            this.stopAnimation();
            this.clearPressTimer();
            this.ready = false;
        };
    };

    setHandle(element: HTMLElement | undefined) {
        this.handleElement = element;
    }

    clearHandle(element: HTMLElement) {
        if (this.handleElement === element) this.handleElement = undefined;
    }

    syncOpen(open: boolean) {
        const collapsed = !open;

        if (this.collapsed === collapsed) return;

        this.stopAnimation();
        this.animationOffset = 0;
        this.collapsed = collapsed;
    }

    setOpen(open: boolean, animate = true) {
        if (this.pointerDown || this.dragging) this.cancelActiveDrag(false);

        const collapsed = !open;

        if (this.collapsed === collapsed) return;

        const oldScreen = this.computeWidthOnScreen();
        this.stopAnimation();
        this.animationOffset = 0;
        this.collapsed = collapsed;

        if (animate) {
            this.snapFrom(oldScreen, this.computePointerBaseWidth());
        }

        this.onOpenChange(open);
    }

    trackPointer = (event: PointerEvent) => {
        this.lastPointer = {
            x: event.clientX,
            y: event.clientY,
            pointerType: event.pointerType,
        };
    };

    handleWindowKeydown = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || !this.pointerDown) return;
        event.preventDefault();
        this.cancelActiveDrag(true);
    };

    handleWindowBlur = () => {
        if (!this.pointerDown && !this.dragging) return;
        this.hovering = false;
        this.cancelActiveDrag(false);
    };

    handlePointerDown = (event: PointerEvent) => {
        if (!event.isPrimary || event.button !== 0 || event.ctrlKey) return;

        if (this.pointerDown) return;

        event.preventDefault();
        const element = this.handleElement;

        if (element) element.setPointerCapture(event.pointerId);

        this.wasCollapsed = this.collapsed;
        this.startX = event.clientX;
        this.dragPointerType = event.pointerType === "touch" ? "touch" : "other";
        const startingWidth = this.resolveStartingWidth();

        this.activePointerId = event.pointerId;
        this.pointerDown = true;
        this.dragging = false;
        this.pressed = false;
        this.startWidth = startingWidth;
        this.dragCollapsed = this.effectiveCollapsed || this.noRoom;
        this.proposed = this.startWidth;

        if (event.pointerType === "mouse") {
            this.updateHoverGrip(event.clientY);
            this.hovering = true;
            this.pressed = true;
        } else if (event.pointerType === "touch") {
            this.gripY = null;
            this.hovering = false;
            this.pressTimer = setTimeout(() => {
                this.pressTimer = undefined;

                if (this.pointerDown) this.pressed = true;
            }, TOUCH_PRESS_DELAY);
        } else {
            this.pressed = true;
        }
    };

    handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType === "mouse" && this.isRealMouseMove(event)) {
            if (this.handleElement) {
                this.updateHoverGrip(event.clientY);
                this.hovering = true;
            }
        }

        if (!this.pointerDown || event.pointerId !== this.activePointerId) return;

        if (!this.dragging) {
            const travel = event.clientX - this.startX;

            const threshold =
                this.dragPointerType === "touch" ? TOUCH_DRAG_THRESHOLD : MOUSE_DRAG_THRESHOLD;

            if (Math.abs(travel) < threshold) return;

            this.dragging = true;
            this.pressed = true;
            this.clearPressTimer();
            this.anchorX = this.startX + Math.sign(travel) * threshold;
        }

        this.applyProposed(Math.round(this.startWidth + (event.clientX - this.anchorX)));
    };

    handlePointerUp = (event: PointerEvent) => {
        if (!this.pointerDown || event.pointerId !== this.activePointerId) return;

        const oldScreen = this.computeWidthOnScreen();
        const wasDragging = this.dragging;
        const proposed = this.proposed;
        const dragCollapsed = this.dragCollapsed;

        this.clearPressTimer();
        this.pressed = false;
        this.pointerDown = false;
        this.activePointerId = null;
        this.dragging = false;
        this.dragCollapsed = false;

        if (wasDragging) {
            if (dragCollapsed || proposed < SIDEBAR_COLLAPSE_WIDTH) {
                const changed = !this.collapsed;
                this.collapsed = true;

                if (changed) this.onOpenChange(false);
            } else if (proposed < SIDEBAR_MIN_WIDTH) {
                const changed = this.collapsed;
                this.collapsed = false;
                this.chosen = SIDEBAR_MIN_WIDTH;

                if (changed) this.onOpenChange(true);
                this.snapFrom(oldScreen, this.computePointerBaseWidth());
            } else {
                const changed = this.collapsed;
                this.collapsed = false;
                this.chosen = clamp(Math.round(proposed), SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH);

                if (changed) this.onOpenChange(true);
            }
        }

        this.releaseCapture(event.pointerId);

        if (event.pointerType === "mouse") {
            this.updateHoverFromPoint(event.clientX, event.clientY);
        } else {
            this.hovering = false;
        }
    };

    handlePointerCancel = (event: PointerEvent) => {
        if (!this.pointerDown) return;

        if (event.pointerId !== this.activePointerId) return;
        this.hovering = false;
        this.cancelActiveDrag(false);
    };

    handleLostPointerCapture = (event: PointerEvent) => {
        if (!this.pointerDown) return;

        if (event.pointerId !== this.activePointerId) return;
        this.hovering = false;
        this.cancelActiveDrag(false);
    };

    handlePointerLeave = (event: PointerEvent) => {
        if (event.pointerType !== "mouse" || this.pointerDown) return;
        this.hovering = false;
    };

    handleKeydown = (event: KeyboardEvent) => {
        if (event.key === "Enter") {
            event.preventDefault();

            if (event.repeat || this.pointerDown) return;
            // Enter toggles: collapse while open, reopen to the last chosen width while collapsed.
            this.setOpen(this.collapsed, false);

            return;
        }

        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();

            if (this.pointerDown) return;

            const direction = event.key === "ArrowLeft" ? -1 : 1;
            const step = event.shiftKey ? 48 : 12;
            this.moveKeyboard(direction, step);

            return;
        }

        if (event.key === "Home") {
            event.preventDefault();

            if (this.pointerDown) return;
            this.setOpen(false, false);

            return;
        }

        if (event.key === "End") {
            event.preventDefault();

            if (this.pointerDown) return;
            this.stopAnimation();
            this.animationOffset = 0;
            const changed = this.collapsed;
            this.collapsed = false;
            this.chosen = SIDEBAR_MAX_WIDTH;

            if (changed) this.onOpenChange(true);
        }
    };

    handleDoubleClick = (event: MouseEvent) => {
        if (this.pointerDown) return;
        event.preventDefault();

        const oldScreen = this.computeWidthOnScreen();
        const changed = this.collapsed;
        this.stopAnimation();
        this.animationOffset = 0;
        this.collapsed = false;
        this.chosen = this.initialWidth;

        if (changed) this.onOpenChange(true);
        this.snapFrom(oldScreen, this.computePointerBaseWidth());
    };

    private availableWidth(): number {
        if (!this.measured) return Number.POSITIVE_INFINITY;

        return Math.max(0, this.containerWidth - this.mainMin);
    }

    private fitWidth(width: number): number {
        return Math.max(0, Math.min(width, this.availableWidth()));
    }

    private collapsedWidth(): number {
        return Math.min(SIDEBAR_RAIL_WIDTH, this.availableWidth());
    }

    private computePointerBaseWidth(): number {
        if (this.pointerDown && !this.dragging) {
            if (this.dragCollapsed) return this.collapsedWidth();

            return this.fitWidth(this.startWidth);
        }

        if (this.dragging) {
            if (this.dragCollapsed) return this.collapsedWidth();

            const available = this.availableWidth();

            if (this.proposed < SIDEBAR_MIN_WIDTH) {
                const minimum = Math.min(SIDEBAR_MIN_WIDTH, available);

                const given = Math.min(
                    Math.round(minimum + sidebarGiveWidth(this.proposed)),
                    available,
                );

                return Math.max(0, given);
            }

            return Math.max(0, Math.min(this.proposed, SIDEBAR_MAX_WIDTH, available));
        }

        if (this.collapsed) return this.collapsedWidth();

        return this.fitWidth(this.chosen);
    }

    private computeWidthOnScreen(): number {
        const base = this.computePointerBaseWidth();
        const width = base + this.animationOffset;

        return Math.max(0, Math.min(width, this.availableWidth()));
    }

    private computeAriaNow(): number {
        if (this.effectiveCollapsed || this.noRoom) return 0;

        const available = this.availableWidth();

        if (this.pointerDown && !this.dragging) {
            if (this.dragCollapsed) return 0;

            return Math.max(0, Math.floor(Math.min(this.startWidth, available)));
        }

        if (this.dragging) {
            if (this.dragCollapsed) return 0;

            if (this.proposed < SIDEBAR_MIN_WIDTH) {
                return Math.max(0, Math.floor(Math.min(SIDEBAR_MIN_WIDTH, available)));
            }

            return Math.max(0, Math.floor(Math.min(this.proposed, SIDEBAR_MAX_WIDTH, available)));
        }

        const chosen = clamp(this.chosen, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH);

        return Math.max(0, Math.floor(Math.min(chosen, available)));
    }

    private computeCursor(): string {
        if (this.effectiveCollapsed || this.noRoom) return "e-resize";

        const maxAllowed = Math.min(SIDEBAR_MAX_WIDTH, this.availableWidth());

        if (maxAllowed > 0) {
            const atMaximum = this.dragging
                ? this.proposed >= maxAllowed
                : this.pointerDown
                  ? this.startWidth >= maxAllowed
                  : this.computeWidthOnScreen() >= maxAllowed - 0.5;

            if (atMaximum) return "w-resize";
        }

        return "col-resize";
    }

    private resolveStartingWidth(): number {
        if (!this.measured) {
            return this.collapsed ? 0 : clamp(this.chosen, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH);
        }

        const currentScreen = this.computeWidthOnScreen();
        const running = this.animationFrame !== undefined;

        if (running) {
            if (this.collapsed || this.noRoom) {
                // A collapse snap below the minimum keeps running.
                return 0;
            }

            this.stopAnimation();
            this.animationOffset = 0;

            return this.clampStartingWidth(currentScreen);
        }

        if (this.collapsed || this.noRoom) return 0;

        return this.clampStartingWidth(currentScreen);
    }

    private clampStartingWidth(screen: number): number {
        const maxAllowed = Math.min(SIDEBAR_MAX_WIDTH, this.availableWidth());
        const rounded = Math.round(screen);

        return Math.min(maxAllowed, Math.max(SIDEBAR_MIN_WIDTH, rounded));
    }

    private applyProposed(next: number) {
        const oldScreen = this.computeWidthOnScreen();
        const nextCollapsed = next < SIDEBAR_COLLAPSE_WIDTH;
        const wasDragCollapsed = this.dragCollapsed;

        this.proposed = next;

        if (nextCollapsed !== wasDragCollapsed) {
            this.dragCollapsed = nextCollapsed;
            this.snapFrom(oldScreen, this.computePointerBaseWidth());
        }
    }

    private moveKeyboard(direction: -1 | 1, step: number) {
        this.stopAnimation();
        this.animationOffset = 0;

        const next = nextKeyboardWidth(this.chosen, this.collapsed, direction, step);

        if (next.collapsed === this.collapsed && next.width === this.chosen) return;

        const wasCollapsed = this.collapsed;
        this.collapsed = next.collapsed;
        this.chosen = next.width;

        if (wasCollapsed !== next.collapsed) this.onOpenChange(!next.collapsed);
    }

    private cancelActiveDrag(decideHover: boolean) {
        const active = this.pointerDown || this.dragging;
        const oldScreen = this.computeWidthOnScreen();
        const wasCollapsed = this.wasCollapsed;
        const previousCollapsed = this.collapsed;
        const pointerId = this.activePointerId;

        this.clearPressTimer();
        this.pressed = false;
        this.pointerDown = false;
        this.activePointerId = null;
        this.dragging = false;
        this.dragCollapsed = false;

        if (active) {
            this.collapsed = wasCollapsed;

            if (this.collapsed !== previousCollapsed) {
                this.onOpenChange(!this.collapsed);
            }

            const target = this.collapsed ? this.collapsedWidth() : this.fitWidth(this.chosen);

            this.snapFrom(oldScreen, target);
        }

        if (pointerId !== null) this.releaseCapture(pointerId);

        if (decideHover && this.lastPointer?.pointerType === "mouse") {
            this.updateHoverFromPoint(this.lastPointer.x, this.lastPointer.y);
        }
    }

    private releaseCapture(pointerId: number) {
        const element = this.handleElement;

        if (element?.hasPointerCapture(pointerId)) {
            element.releasePointerCapture(pointerId);
        }
    }

    private clearPressTimer() {
        if (this.pressTimer === undefined) return;
        clearTimeout(this.pressTimer);
        this.pressTimer = undefined;
    }

    private stopAnimation() {
        if (this.animationFrame !== undefined) {
            cancelAnimationFrame(this.animationFrame);
        }

        this.animationFrame = undefined;
    }

    private snapFrom(oldScreen: number, newScreen: number) {
        this.stopAnimation();

        const offset = prefersReducedMotion.current ? 0 : oldScreen - newScreen;
        this.animationOffset = offset;

        if (offset === 0) return;

        this.animationFrom = offset;
        this.animationStart = performance.now();

        const tick = (now: number) => {
            const progress = Math.min(1, (now - this.animationStart) / SNAP_DURATION);
            this.animationOffset = this.animationFrom * (1 - SIDEBAR_SNAP_EASING(progress));

            if (progress < 1) {
                this.animationFrame = requestAnimationFrame(tick);
            } else {
                this.animationFrame = undefined;
                this.animationOffset = 0;
            }
        };

        this.animationFrame = requestAnimationFrame(tick);
    }

    private isRealMouseMove(event: PointerEvent): boolean {
        if (event.pointerType !== "mouse") return false;

        if (event.movementX !== 0 || event.movementY !== 0) return true;

        const last = this.lastPointer;

        if (!last) return true;

        return event.clientX !== last.x || event.clientY !== last.y;
    }

    private updateHoverGrip(clientY: number) {
        const element = this.handleElement;

        if (!element) return;

        const rect = element.getBoundingClientRect();

        const localY = clamp(
            clientY - rect.top,
            GRIP_EDGE_INSET,
            Math.max(GRIP_EDGE_INSET, rect.height - GRIP_EDGE_INSET),
        );

        const pixelRatio = window.devicePixelRatio || 1;
        this.gripY = roundToDevicePixel(localY, pixelRatio);
    }

    private updateHoverFromPoint(x: number, y: number) {
        const element = this.handleElement;

        if (!element) {
            this.hovering = false;

            return;
        }

        const rect = element.getBoundingClientRect();
        const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
        this.hovering = inside;

        if (inside) this.updateHoverGrip(y);
    }
}
