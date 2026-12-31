// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { EditorView } from '@codemirror/view'
import { EditorState } from '@codemirror/state'
import { arrowLinesAt, foldArrows } from '../src/runtime/editor/plugins/foldArrows'
import { state } from './helpers'

const DOC = `---
title: x
---
# Heading

para one
para two

- item
  more of it
  - nested
- other

\`\`\`ts
const a = 1
const b = 2
\`\`\``

describe('the arrows of the block under the pointer', () => {
    const s = state(DOC)
    it.each([
        ['a heading', '# Heading', []],
        ['a later line of a paragraph', 'para two', ['para one']],
        ['a later line of a list item', '  more of it', ['- item']],
        ['a nested item, not the one around it', '  - nested', []],
        ['the middle of a code block, whose lines can fold too', 'const b', ['```ts']],
        ['frontmatter, which isn\'t a block', 'title: x', []],
    ])('%s', (_name, over, before) => {
        expect(arrowLinesAt(s, DOC.indexOf(over))).toEqual([...before, over].map(text => DOC.indexOf(text)))
    })

    it('is the line\'s own in code', () => {
        const code = EditorState.create({ doc: 'function a() {\n  b()\n}' })
        expect(arrowLinesAt(code, 15)).toEqual([15])
    })
})

describe('foldArrows', () => {
    const editor = (show?: Parameters<typeof foldArrows>[0]) => new EditorView({ state: state(DOC, foldArrows(show)) }).dom
    it('says when they show on the editor, for the stylesheet', () => {
        expect(['block', 'editor', 'folded'].map(show => editor(show as 'block').dataset.foldArrows)).toEqual(['block', 'editor', 'folded'])
        for (const show of [undefined, true, 'always'] as const) {
            expect(editor(show).dataset.foldArrows).toBeUndefined()
            expect(editor(show).querySelector('.cm-foldGutter')).toBeTruthy()
        }
        expect(editor(false).querySelector('.cm-foldGutter')).toBeNull()
    })
})
