import { foldGutter, syntaxTree } from '@codemirror/language'
import { ViewPlugin, type EditorView, type ViewUpdate } from '@codemirror/view'
import { firstRow } from '../utility/tools'
import { FOLD_ICON, svg } from './codemirror-widgets/proseCalloutWidget'

function arrow(open: boolean) {
    const el = document.createElement('span')
    el.className = 'cm-fold-arrow'
    el.dataset.open = String(open)
    el.innerHTML = svg(FOLD_ICON, 14)
    return el
}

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
            read: () => [...view.dom.querySelectorAll<HTMLElement>('.cm-foldGutter .cm-fold-arrow')].flatMap((el) => {
                const { offsetTop, offsetHeight } = el.parentElement!
                // The spacer that gives the gutter its width has no height.
                if (!offsetHeight) return []
                const row = firstRow(view, view.lineBlockAtHeight(offsetTop * view.scaleY - view.documentPadding.top + 1).from)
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

/** CodeMirror's fold gutter with the callouts' arrow, beside the first row of what it folds. */
export const foldArrows = () => [foldGutter({ markerDOM: arrow }), besideFirstRow]
