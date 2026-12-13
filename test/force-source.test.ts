// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { defineComponent, nextTick } from 'vue'
import { EditorState, StateEffect, StateField } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import wysiwyg from '../src/runtime/editor/wysiwyg'
import { forceSource } from '../src/runtime/editor/utility/tools'
import { propertiesPanel } from '../src/runtime/editor/plugins/codemirror-plugin-proses/propertiesPlugin'
import { tableEntry } from '../src/runtime/editor/plugins/codemirror-widgets/proseTableWidget'
import { vueRenderers } from '../src/runtime/vue/renderers'
import { suggestCollab, suggestConfig, suggestionsField } from './fixtures/suggest/suggest-editor'
import { spans } from './fixtures/suggest/suggestions'
import { renderers } from './helpers'

// The table's Nuxt UI context menu stands in as its content, so the table's cells render.
vi.mock('./stub-component', () => ({ default: defineComponent({ inheritAttrs: false, setup: (_p, { slots }) => () => slots.default?.() }) }))

// happy-dom fires `selectionchange` synchronously (browsers queue it), re-entering a focused view mid-update; these
// tests set selections by dispatch, so it's dropped.
const dispatchEvent = document.dispatchEvent.bind(document)
document.dispatchEvent = e => e.type === 'selectionchange' || dispatchEvent(e)
// happy-dom has no canvas; the hanging-indent plugin measures text with one.
HTMLCanvasElement.prototype.getContext = (() => ({ font: '', measureText: (s: string) => ({ width: s.length }) })) as never

/** Settles the microtasks a change queues (the suggestion refresh, then what it re-renders). */
const settle = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve()
}

const setForced = StateEffect.define<{ from: number, to: number }[]>()
const forcedField = StateField.define<{ from: number, to: number }[]>({
    create: () => [],
    update: (value, tr) => tr.effects.find(e => e.is(setForced))?.value ?? value,
})

const DOC = `---
title: x
---
para

> [!note] Title
> body text

| a | b |
| - | - |
| c | d |

- item one
- item two
- [ ] task

end`

describe('forceSource', () => {
    // The cursor sits in the last line, outside every block.
    const view = new EditorView({
        parent: document.body,
        state: EditorState.create({
            doc: DOC,
            selection: { anchor: DOC.length },
            extensions: [wysiwyg(), renderers, propertiesPanel(), forcedField, forceSource.compute([forcedField], s => s.field(forcedField))],
        }),
    })
    const at = (text: string) => DOC.indexOf(text)
    /** Sets the forced ranges with nothing else in the transaction: no doc or selection change. */
    const force = (...ranges: { from: number, to: number }[]) => view.dispatch({ effects: setForced.of(ranges) })
    const has = (selector: string) => !!view.contentDOM.querySelector(selector)

    it.each([
        ['callout', '.cm-callout-widget', 'body text', '> [!note] Title'],
        ['table', '.cm-table-widget', '| c | d |', '| a | b |'],
        ['properties panel', '.cm-properties-widget', 'title: x', 'title: x'],
    ])('a %s containing a forced range renders as source, and as the widget again once it is gone', (_name, widget, inside, source) => {
        expect(has(widget)).toBe(true)
        force({ from: at(inside) + 1, to: at(inside) + 2 })
        expect(has(widget)).toBe(false)
        expect(view.contentDOM.textContent).toContain(source)
        force()
        expect(has(widget)).toBe(true)
    })

    it('a list marker or task in a forced range shows its source: no bullet dot, no checkbox', () => {
        const line = (text: string) => view.domAtPos(at(text)).node.parentElement!.closest('.cm-line')!
        expect(line('item two').classList).not.toContain('cm-list-line-editing-mark')
        expect(has('.cm-task-checkbox-wrapper')).toBe(true)
        force({ from: at('- item two'), to: at('- item two') + 1 }, { from: at('- [ ]'), to: at('- [ ]') + 1 })
        expect(line('item two').classList).toContain('cm-list-line-editing-mark')
        expect(line('item one').classList).not.toContain('cm-list-line-editing-mark')
        expect(has('.cm-task-checkbox-wrapper')).toBe(false)
        force()
        expect(line('item two').classList).not.toContain('cm-list-line-editing-mark')
        expect(has('.cm-task-checkbox-wrapper')).toBe(true)
    })
})

describe('suggesting in a table cell', () => {
    it('backspace marks the character for deletion and keeps it, in the source and the cell', async () => {
        const doc = new Y.Doc()
        const text = doc.getText('content')
        const base = 'intro\n\n| a | b |\n| - | - |\n| cd | e |\n\nend'
        text.insert(0, base)
        const view = new EditorView({
            parent: document.body,
            state: EditorState.create({
                doc: base,
                extensions: [
                    wysiwyg(), vueRenderers(), suggestCollab(text, null), suggestConfig.of({ by: 'B', name: 'B', suggesting: true }),
                    forceSource.compute([suggestionsField], s => s.field(suggestionsField).list),
                ],
            }),
        })
        const widget = view.contentDOM.querySelector<HTMLElement>('.cm-table-widget')!
        tableEntry.get(widget)!(true) // into the last row's first cell, as ↑ from below does
        await nextTick()
        const cell = EditorView.findFromDOM(widget.querySelector<HTMLElement>('tbody .cm-editor')!)!
        cell.dispatch({ selection: { anchor: 2 } })
        // What Backspace after `cd` does in the cell.
        cell.dispatch({ changes: { from: 1, to: 2 }, selection: { anchor: 1 }, userEvent: 'delete.backward' })

        const d = base.indexOf('cd') + 1
        expect(view.state.doc.toString()).toBe(base)
        expect(cell.state.doc.toString()).toBe('cd')
        expect(spans(text).filter(s => s.sug).map(s => [s.from, s.to, s.sug!.kind])).toEqual([[d, d + 1, 'del']])

        // The mark shows: the table turns into source, and typing carries on in the editor.
        await settle()
        expect(view.contentDOM.querySelector('.cm-table-widget')).toBeNull()
        expect(view.contentDOM.querySelector('.cm-sug-del')?.textContent).toBe('d')
        expect(view.hasFocus).toBe(true)
        expect(view.state.selection.main.head).toBe(d)
        view.destroy()
    })
})
