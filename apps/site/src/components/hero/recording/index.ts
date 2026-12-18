// The format the hero's recording is stored in: written by ../recorder.ts, replayed by ../player.ts.
// Elements are numbered in document order, first the opening frame's and then each one added later.

export interface Animation {
    keyframes: Keyframe[];
    options: KeyframeAnimationOptions;
}

export type Operation =
    /** Sets an attribute; null removes it. */
    | [element: number, attribute: string, value: string | null]
    /** Replaces the children: a number is an element that already exists, a string is new HTML. */
    | [element: number, children: (number | string)[]]
    | [element: number, scrollTop: number]
    /** Runs a Web Animation, which Svelte's transitions use. */
    | [element: number, animation: Animation];

export interface Recording {
    /** When each chapter starts, in milliseconds. */
    chapters: [name: string, start: number][];
    length: number;
    frames: [time: number, operations: Operation[]][];
}

const svg = "http://www.w3.org/2000/svg";

/** Parses HTML as children of `parent`: an SVG's children only become SVG elements inside an <svg>. */
export function parse(html: string, parent: Element) {
    const template = document.createElement("template");

    if (parent.namespaceURI !== svg) {
        template.innerHTML = html;

        return template.content;
    }

    template.innerHTML = `<svg>${html}</svg>`;

    const fragment = document.createDocumentFragment();

    fragment.append(...(template.content.firstElementChild?.childNodes ?? []));

    return fragment;
}
