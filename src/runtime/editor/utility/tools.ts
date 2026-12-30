import { EditorView } from '@codemirror/view'
import { Facet, StateEffect, StateField, type EditorState } from '@codemirror/state'

/**
 * Ranges that render as Markdown source, as if the selection touched them, in any view (read-only ones too): a block
 * widget containing one shows as text, and so does syntax a plugin would hide or replace there. For marks a host
 * draws over the text, which a widget or hidden syntax would hide, e.g. pending suggestions:
 * `forceSource.compute([suggestionsField], s => s.field(suggestionsField).list)`.
 */
export const forceSource = Facet.define<readonly { from: number, to: number }[], readonly { from: number, to: number }[]>({
    combine: values => (values.length === 1 ? values[0]! : values.flat()),
    // By value, so a host recomputing the same ranges doesn't rebuild every plugin.
    compare: (a, b) => a.length === b.length && a.every((r, i) => r.from === b[i]!.from && r.to === b[i]!.to),
})

/** True when a `forceSource` range overlaps [from, to] (more than sharing an edge). */
export function sourceForced(state: EditorState, from: number, to: number): boolean {
    return state.facet(forceSource).some(r => r.from < to && r.to > from)
}

/** Did `forceSource` change between the two states (a transaction's or a view update's)? */
export const forceSourceChanged = (u: { startState: EditorState, state: EditorState }) => u.startState.facet(forceSource) !== u.state.facet(forceSource)

/**
 * True when any selection range touches [from, to] (inclusive, so a cursor sitting
 * right at a node edge counts as "in" it), or a `forceSource` range overlaps it. The single
 * live-preview predicate: show source when it touches, render otherwise. A non-editable view
 * (read-only editor, nested rendering such as a callout body) never reveals source for its selection.
 */
export function selectionTouches(state: EditorState, from: number, to: number): boolean {
    if (sourceForced(state, from, to)) return true
    if (!state.facet(EditorView.editable)) return false
    for (const r of state.selection.ranges) {
        if (r.from <= to && r.to >= from) return true
    }
    return false
}

/** True when any selection range lies entirely inside [from, to]. Never in a non-editable view (see `selectionTouches`). */
export function selectionWithin(state: EditorState, from: number, to: number): boolean {
    if (!state.facet(EditorView.editable)) return false
    for (const r of state.selection.ranges) {
        if (r.from >= from && r.to <= to) return true
    }
    return false
}

/** True when `a` and `b` are on the same visual (wrapped) line; true when either isn't rendered. */
export function sameVisualLine(view: EditorView, a: number, b: number): boolean {
    const ca = view.coordsAtPos(a), cb = view.coordsAtPos(b)
    return !ca || !cb || Math.abs(ca.top - cb.top) < 1
}

/**
 * Middle of the first row drawn in the line at `pos` (its text, or a code block's label), from the line's top, so it holds
 * while a host moves its lines. None for a block widget.
 */
export function firstRow(view: EditorView, pos: number): number | undefined {
    const { node } = view.domAtPos(pos)
    const line = (node instanceof Element ? node : node.parentElement)?.closest('.cm-line')
    if (!line) return
    const range = document.createRange()
    range.selectNodeContents(line)
    const row = [...range.getClientRects()].find(({ width, height }) => width && height)
    return row && row.top + row.height / 2 - line.getBoundingClientRect().top
}

/** Nesting depth of a line: each tab or 4-space group after its leading `>` quote markers is one level. */
export function indentLevel(lineText: string): number {
    let level = 0
    for (let i = /^(?: {0,3}> ?)*/.exec(lineText)![0].length; i < lineText.length; ) {
        if (lineText[i] === '\t') i++
        else if (lineText.startsWith('    ', i)) i += 4
        else break
        level++
    }
    return level
}

/**
 * Live-preview reveal rules shared by the list, task and hanging-indent plugins (Obsidian's): a bullet shows its
 * source while a cursor is on the mark itself (`|-|`, not after the space); a task while it's anywhere from the
 * list mark to the closing `]`; both while a `forceSource` range overlaps that span.
 */
export function markRevealed(state: EditorState, mark: { from: number, to: number }, taskMarker?: { to: number } | null): boolean {
    const to = taskMarker ? taskMarker.to : mark.to
    return selectionWithin(state, mark.from, to) || sourceForced(state, mark.from, to)
}

export const setMouseSelecting = StateEffect.define<boolean>()

/**
 * True while the user is drag-selecting. Prose plugins skip rebuilds during the drag and
 * rebuild once on release, so marks reveal on mouseup (like Obsidian) instead of flickering
 * on every mousemove.
 */
export const mouseSelectingField = StateField.define<boolean>({
    create: () => false,
    update(value, tr) {
        for (const e of tr.effects) if (e.is(setMouseSelecting)) return e.value
        return value
    },
})

export const mouseSelectingTracker = [
    mouseSelectingField,
    EditorView.domEventHandlers({
        mousedown(_e, view) {
            const up = () => {
                window.removeEventListener('mouseup', up)
                view.dispatch({ effects: setMouseSelecting.of(false) })
            }
            window.addEventListener('mouseup', up)
            view.dispatch({ effects: setMouseSelecting.of(true) })
        },
    }),
]
