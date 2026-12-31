import { foldGutter, language, syntaxTree } from '@codemirror/language'
import type { EditorState, Extension } from '@codemirror/state'
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import { blockAt } from '../../kit/blocks'
import { firstRow } from '../utility/tools'
import { FOLD_ICON, svg } from './codemirror-widgets/proseCalloutWidget'

/**
 * When fold arrows show: `always`; beside the `block` under the pointer; all of them while the pointer is over the
 * `editor`; or only beside what's `folded`. What's folded shows its arrow in each case, and so does every arrow the
 * pointer is on, and all of them where there's no pointer to hover with (a touch screen).
 */
export type FoldArrows = 'always' | 'block' | 'editor' | 'folded'

function arrow(open: boolean) {
    const el = document.createElement('span')
    el.className = 'cm-fold-arrow'
    el.dataset.open = String(open)
    el.innerHTML = svg(FOLD_ICON, 14)
    return el
}

/** The arrows drawn, each with the start of its line. The spacer that gives the gutter its width has no height. */
const drawn = (view: EditorView) => [...view.dom.querySelectorAll<HTMLElement>('.cm-foldGutter .cm-fold-arrow')].flatMap((el) => {
    const { offsetTop, offsetHeight } = el.parentElement!
    return offsetHeight ? [{ el, from: view.lineBlockAtHeight(offsetTop * view.scaleY - view.documentPadding.top + 1).from }] : []
})

/**
 * A gutter element is as high as its whole line: a wrapped line, a heading's padding. This puts each arrow beside the
 * first row instead (`--row`, from the element's top), measured, so a host can set any size, height or padding. By
 * layout, not by where things are on screen: a host can be moving lines and gutter just then.
 */
const besideFirstRow = ViewPlugin.fromClass(class {
    constructor(view: EditorView) {
        this.place(view)
    }

    update(u: ViewUpdate) {
        if (u.geometryChanged || u.viewportChanged || syntaxTree(u.startState) !== syntaxTree(u.state)) this.place(u.view)
    }

    place(view: EditorView) {
        view.requestMeasure({
            key: this,
            read: () => drawn(view).flatMap(({ el, from }) => {
                const row = firstRow(view, from)
                return row === undefined ? [] : [{ el, row: `${(row / view.scaleY).toFixed(1)}px` }]
            }),
            write: (arrows) => {
                for (const { el, row } of arrows) {
                    el.style.setProperty('--row', row)
                    el.title ||= view.state.phrase(el.dataset.open === 'true' ? 'Fold line' : 'Unfold line')
                }
            },
        })
    }
})

/** The starts of the lines whose arrows belong to the line at `pos`: its own (code in a fence has some) and its block's first. */
export function arrowLinesAt(state: EditorState, pos: number): number[] {
    const { from, text } = state.doc.lineAt(pos)
    const block = state.facet(language)?.name === 'markdown' && blockAt(state, from + /^\s*/.exec(text)![0].length)
    return block && block.from !== from ? [block.from, from] : [from]
}

/** Marks the arrows of the block under the pointer (`data-near`). Typing takes the mark away until the pointer moves. */
const underPointer = ViewPlugin.fromClass(class {
    private near: number[] = []

    constructor(private readonly view: EditorView) {
        // Not a plugin's `eventHandlers`: those hear the text only, not the gutters beside it.
        view.dom.addEventListener('mousemove', this.move)
        view.dom.addEventListener('mouseleave', this.leave)
    }

    private readonly move = ({ clientY }: MouseEvent) => {
        const { view } = this
        this.point(arrowLinesAt(view.state, view.lineBlockAtHeight(clientY - view.documentTop).from))
    }

    private readonly leave = () => this.point([])

    private point(near: number[]) {
        if (near.join() === this.near.join()) return
        this.near = near
        this.mark()
    }

    private mark() {
        this.view.requestMeasure({
            key: this,
            read: drawn,
            write: (arrows) => {
                for (const { el, from } of arrows) el.toggleAttribute('data-near', this.near.includes(from))
            },
        })
    }

    update(u: ViewUpdate) {
        if (u.docChanged) this.near = []
        if (u.docChanged || u.geometryChanged || u.viewportChanged || syntaxTree(u.startState) !== syntaxTree(u.state)) this.mark()
    }

    destroy() {
        this.view.dom.removeEventListener('mousemove', this.move)
        this.view.dom.removeEventListener('mouseleave', this.leave)
    }
})

/**
 * CodeMirror's fold gutter with the callouts' arrow, beside the first row of what it folds. `show` says when (`true` is
 * `always`); `false` is no gutter at all.
 */
export function foldArrows(show: boolean | FoldArrows = 'always'): Extension {
    if (!show) return []
    const arrows = [foldGutter({ markerDOM: arrow }), besideFirstRow]
    if (show === true || show === 'always') return arrows
    return [arrows, EditorView.editorAttributes.of({ 'data-fold-arrows': show }), show === 'block' ? underPointer : []]
}
