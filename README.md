# CodeMirror 6 WYSIWYG OFM Editor

## Credits and References, first of all
### Primary Credits
- https://github.com/segphault/codemirror-rich-markdoc, **_for the foundation of this entire project._**
- https://github.com/erykwalder/lezer-markdown-obsidian, for OFM Lezer Parsers.
- https://github.com/surmon-china/vue-codemirror, for the CodeMirror 6 component in Vue.
- https://github.com/mgmeyers/obsidian-indentation-guides, for indentation guides
- https://github.com/thecodrr/alfaaz, for insanely fast word/line-counting functions
- https://github.com/yuri2peter/codemirror-ai-enhancer, for providing the simple AI completion editing experience

### Related References & Resources
- https://github.com/ebullient/markdown-it-obsidian-callouts, for his awesome markdown-to-html callouts markdown-it plugin (rendered callouts up to 0.3)
- Markdown-It (rendered callouts and table cells up to 0.3)
- https://github.com/heavycircle/remark-obsidian, for mostly wiki link alias & highlights & callouts parsing
- https://github.com/flowershow/remark-wiki-link, for wiki link parsing
- https://github.com/CTRL-Neo-Studios/simple-markdown-editor, my initial trial that quickly degraded into a shitslop because of overuse of AI
- https://github.com/nothingislost/obsidian-codemirror-options
- https://github.com/nothingislost/obsidian-cm6-attributes

## Disclaimer
I have used DeepSeek V4 Pro + Claude Opus 5 + Claude Sonnet 5 in the process of developing this editor numerous times, so do expect errors or inconsistencies in some parts of the code.

## Introduction
Do I even need an intro?

This is a CodeMirror 6 WYSIWYG Obsidian-Flavored Markdown Editor project that aims to recreate Obsidian's implementation of a WYSIWYG Markdown editor in CodeMirror 6.

That being said, please do note that:
- This is more of a synthesized project from multiple different projects, as you can see from the credits section
- The CodeMirror implementation is not a one-on-one replica. Since we don't have access to Obsidian's AST, we don't know how they parse markdown into node-marks and decorating them with CodeMirror. We could only try to imitate how they parse and decorate their markdowns judging from the class styling in their raw HTML.
- When using this editor, you may feel that some small user experiences does not mach the UX of Obsidian's markdown editor. Yes, this is a known issue, and we're trying to "fix" them.

## Installation

The package has an entry for each kind of app:

| Your app | Import from | Install |
|---|---|---|
| Nuxt | `…/nuxt` (the module) | `bun add @type32/codemirror-rich-obsidian-editor @nuxt/ui` |
| Vue (Vite) | `…/vue` | `bun add @type32/codemirror-rich-obsidian-editor @nuxt/ui tailwindcss vue-router katex` ([Nuxt UI's Vue setup](https://ui.nuxt.com/docs/getting-started/installation/vue)) |
| Any CodeMirror 6 editor | the package root | `bun add @type32/codemirror-rich-obsidian-editor @codemirror/state @codemirror/view @codemirror/commands katex` |
| Rendering notes (reading view, publish, chat) | `…/comark` | `bun add comark` as well |

The root is the framework-free core (the live preview, its facets, commands, link search, the frontmatter and table helpers, and every type), and the Vue and Nuxt entries are built on it.

Your package manager installs the rest as peer dependencies: CodeMirror and Lezer, `katex` and `vue-codemirror6`. List a package yourself when your own code imports it (a strict installer like pnpm hides the others), as the Vue and CodeMirror rows do for `katex`'s stylesheet and CodeMirror's modules. A CodeMirror-only app also gets `vue-codemirror6` and Vue installed, but never loads them.

### Nuxt

```ts
export default defineNuxtConfig({
	// Your config...
	modules: [
		// Your other modules...
		'@type32/codemirror-rich-obsidian-editor/nuxt',
	],
})
```

`<Editor>` and `<CodeEditor>` are auto-imported and the stylesheet is added for you. Until 0.5 the module was the package root.

### Vue

```ts
// main.ts, with Nuxt UI's Vite plugin (`ui()` from '@nuxt/ui/vite') in vite.config.ts
import './main.css'                                              // @import "tailwindcss"; @import "@nuxt/ui";
import 'katex/dist/katex.min.css'
import '@type32/codemirror-rich-obsidian-editor/tailwind.css'   // the editor's stylesheet, compiled by your Tailwind
import ui from '@nuxt/ui/vue-plugin'
createApp(App).use(ui).mount('#app')
```

```vue
<script setup lang="ts">
import { Editor } from '@type32/codemirror-rich-obsidian-editor/vue'
</script>

<template>
	<UApp>
		<Editor v-model="doc" />
	</UApp>
</template>
```

If your app could load two copies of Nuxt UI (a linked package, a workspace), add `resolve: { dedupe: ['@nuxt/ui', 'reka-ui'] }` to the Vite config. With two copies, tooltips can't find `<UApp>`. The Nuxt module does this itself.

### CodeMirror only

```ts
import 'katex/dist/katex.min.css'
import '@type32/codemirror-rich-obsidian-editor/editor.css'
import { EditorView, drawSelection, keymap } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { internalLinkMapFacet, wysiwyg } from '@type32/codemirror-rich-obsidian-editor'

new EditorView({
	parent: document.querySelector('.cm-rich-editor')!,   // the stylesheet is scoped to `.cm-rich-editor`
	doc: markdown,
	extensions: [
		history(), drawSelection(), keymap.of([...defaultKeymap, ...historyKeymap]), EditorView.lineWrapping,
		wysiwyg(),
		internalLinkMapFacet.of(links),
	],
})
```

Everything in the note renders as it does in `<Editor>`: marks, links, tags, math, tasks, lists, callouts and code. A few surfaces are UI the core doesn't draw:
- **Tables and the properties panel** stay markdown unless a `tableRenderer` / `propertiesRenderer` draws them (`Renderer<P> = (view, el, props) => { update(props), destroy() }`, with `propertiesPanel()` for the frontmatter). The Vue ones are `vueRenderers()` from `/vue`.
- **`[[` completion** needs a list: add `linkSuggestPlugin` and render `linkSuggestionsIn(state)`, picking with `pickLinkSuggestion(view, item)`.

`editor.css` is precompiled: Tailwind's theme and the utilities the editor uses, plus Nuxt UI's design tokens with their default colours (primary green, neutral slate). It has no preflight and doesn't style `body`. A `.dark` class on an ancestor switches to dark colours. Override the `--ui-*` variables to match your theme.

Customize the editor fonts:

```css
@import 'tailwindcss';
@import '@nuxt/ui';

@theme static {
	/* Your Config Here... */
	
	--font-sans: /* Your Config Here... */;

	--font-editor: 'SF Pro Display', 'Segoe UI Variable Static Display', var(--font-sans, sans-serif);

	--font-editor-code: 'Google Sans Code', 'JetBrains Mono', 'Consolas', var(--font-mono, ui-monospace);

	/* Your Config Here... */
}
```

Customize lists, indentation and checkboxes (Obsidian's variable names; defaults shown). List marks, quote markers and indentation keep their source characters, so revealing them never moves text, and wrapped lines line up with the text after them:

```css
:root {
	--list-indent: 2.25em;                /* one indent level: a leading tab or 4 spaces, in lists and plain lines */
	--list-padding-inline-start: 0.75em;  /* space before a list mark */
	--list-marker-color: var(--ui-text-dimmed);
	--list-bullet-size: 0.3em;
	--list-bullet-radius: 50%;

	--checkbox-size: 1em;
	--checkbox-radius: 50%;
	--checkbox-margin-inline-start: 0.5em;
	--checkbox-margin-inline-end: 0.25em;
	--checkbox-color: var(--ui-primary);
	--checkbox-border-color: var(--ui-border-accented);
	--checkbox-marker-color: var(--ui-bg);

	--indentation-guide-width: 1px;
	--indentation-guide-width-active: 1px;
	--indentation-guide-color: color-mix(in oklab, var(--ui-text) 12%, transparent);
	--indentation-guide-color-active: color-mix(in oklab, var(--ui-text) 30%, transparent);
	--indentation-guide-editing-indent: 0.85em; /* guide offset inside its indent level */
}
```

Customize heading sizes (Obsidian's variable names; defaults shown). Restyle the rest through `.cm-heading` and `.cm-heading-1` to `-6`; fold arrows stay beside a heading's first row at any size or padding:

```css
:root {
	--h1-size: clamp(1.625rem, 5cqw, 2.25rem); /* follows the container's width, if it's a CSS container */
	--h2-size: 1.375rem;
	--h3-size: 1.1875rem;
	--h4-size: 1.0625rem;
	--h5-size: 1em;
	--h6-size: 1em;
}
```

Choose when fold arrows show. What's folded always shows its own, and a touch screen shows them all:

```vue
<Editor v-model="doc" />                          <!-- always (the default) -->
<Editor v-model="doc" fold-gutter="block" />      <!-- beside the block under the pointer -->
<Editor v-model="doc" fold-gutter="editor" />     <!-- all of them while the pointer is over the editor -->
<Editor v-model="doc" fold-gutter="folded" />     <!-- only beside what's folded -->
<Editor v-model="doc" :fold-gutter="false" />     <!-- no arrows -->
```

`<CodeEditor>` takes the same, where a block is a line. Without Vue it's `foldArrows('block')`, and the type is `FoldArrows`.

Customize code blocks. Fenced code is highlighted with the language from its info string (`@codemirror/language-data`, loaded on demand; pass your own list as `<Editor :markdown="{ codeLanguages }">`, or `wysiwyg({ lezer: { codeLanguages } })` without Vue). As in Obsidian, a rendered block shows the language's name top-right, taken from that list (a copy icon when there's none; click to copy the code), and a cursor anywhere inside reveals both fences. An unclosed fence stays as source. Tokens get `cm-code-*` classes, and blocks and inline code take their box from the same variables, so it's all plain CSS (`:root` for light, `.dark` for dark):

```css
:root {
	--code-background: …; --code-border-width: …; --code-border-color: …; --code-radius: …; --code-size: …;
	--code-normal: …; --code-comment: …; --code-function: …; --code-important: …;
	--code-keyword: …; --code-operator: …; --code-property: …; --code-punctuation: …;
	--code-string: …; --code-tag: …; --code-value: …;
}
```

Task statuses work like Obsidian: any single character between the brackets (`- [/]`, `- [-]`, `- [>]`…) followed by a space makes a task. Every status but a space renders checked; only `x`/`X` are struck through. The status is on both the line (`.cm-task-line[data-task="/"]`) and the checkbox (`.cm-task-checkbox-wrapper[data-task="/"]`) for styling.

### Properties (frontmatter)

Frontmatter shows as Obsidian's Properties panel above the note. Each row has a type icon (click for the type menu and Remove), the name (click to rename; position and comments are kept), and an editor for the value:
- **Text** (wikilinks render as links), **Number**, **Checkbox**, **Date**, **Date & time**.
- **List**, **Tags** and **Aliases** as pills.
- **Nested objects** as indented rows.

Edits rewrite only the YAML they change, so comments, key order, quoting and flow style survive. Every edit is one undo step. Invalid YAML, or YAML that isn't a mapping, stays as source.

Keyboard, as in Obsidian:
- **↑** from the first line of the note goes to **Add property**.
- **↑/↓/Tab** move between rows, and **Enter** edits the value with its text selected. Enter saves; Escape cancels.
- **Escape** on a row returns to the note.

Typing can't reach the YAML behind the panel: Backspace at the start of the body and select-all + delete leave it intact.

```vue
<Editor v-model="doc" :properties="{
	types: vaultTypes,                                  // e.g. { rating: 'number', due: 'date' }; other keys are inferred
	onTypeChange: (key, type) => saveType(key, type),   // persist the user's choice (Obsidian's types.json)
	keySuggestions: allPropertyNames,                   // names offered while adding a property, with `types`' keys
	valueSuggestions: key => key === 'tags' ? allTags : [], // offered while editing a text value or adding to a list
}" />
<Editor v-model="doc" :properties="false" />  <!-- raw YAML -->
<Editor v-model="doc" context-menu-size="sm" />  <!-- Nuxt UI size of the property type menu and the table context menu (default md) -->
```

Callouts render the way Obsidian renders them: the title and body are drawn by read-only copies of the editor itself, so everything a note can contain works inside, with each source line on its own line. That includes links, tags, highlights, math, lists, tasks, highlighted code, tables and nested callouts. Links inside work as links. Clicking anywhere else selects the whole callout source to edit it, and the `</>` button puts the cursor at its start. `[!type]-` starts folded and `+` open; the chevron folds and unfolds without touching the source. The widget carries `data-callout` (the lower-cased type), `data-callout-metadata` (after `|`) and `data-callout-fold`, and has `.is-collapsible`/`.is-collapsed`. Icons follow Obsidian's defaults and aliases (`tip`/`hint`/`important`, `warning`/`caution`/`attention`, …).

List and quote editing follows Obsidian:
- **Enter** continues a list item (next number, a fresh `[ ]` for tasks) or a quote. On an empty item, a nested one moves up a level and a top-level one ends the list; on an empty `> ` line the quote ends.
- **Shift-Enter** starts a new line inside the item, indented to its text.
- **Tab / Shift-Tab** move an item, with its children, a level in or out. The first item of a list stays put. In quotes the indentation goes after the `>`.
- **Backspace** deletes one character; it never removes a list mark on its own.
- **Ordered lists are renumbered after every edit** that touches them, in sequence from their first number. Lists split only by blank lines or a `.`/`)` change count as one. Undo reverts the edit and the renumbering together. Loading or setting the document programmatically never renumbers. Turn it off with `listRenumbering.of(false)`, or pass a function to decide per transaction (see [Collaboration](#collaboration)).

Typing `[[` (or `![[`) opens Obsidian's link completion: the notes of `internalLinkMap`, ranked as you type (exact name, prefix, word start, inside a name, file path, then fuzzy), and their aliases, which complete to `[[name|alias]]`. `[[name#` offers that note's headings and `[[name#^` its blocks; `[[#` and `[[#^` offer the current note's. Only the rows in view are rendered, so a vault of any size scrolls smoothly. Give the extra targets on each link:

```ts
const internalLinkMap: InternalLink[] = [{
	name: 'My Note', filePath: '/notes/my-note.md', referenceId: 'my-note',
	aliases: ['Personal notes'],                                 // offered with the notes; picked as [[My Note|Personal notes]]
	headings: ['Overview', 'Ideas'],                             // after [[My Note#
	blocks: [{ id: 'key', text: 'The one thing to remember' }],  // after [[My Note#^
}]
```

With nothing typed, links keep the map's order, so a host can put recent notes first.

### Embeds and custom code blocks

`![[link]]` renders as an embed when its `InternalLink` has `embedMount` (a function) or `embedComponent` (a Vue component). A fenced code block whose info string matches a `specialCodeBlockMap` entry renders with its `mount` or `component` instead of as code:

```ts
const kanban: EmbedMount = (el, props) => {          // props: linkData, filePath, subpath, display, ...componentProps
	const board = renderBoard(el, props.filePath)
	return () => board.destroy()                       // called when the embed goes
}
const links: InternalLink[] = [
	{ name: 'Board.kanban', referenceId: 'board', embedMount: kanban },
	{ name: 'Photo.png', referenceId: 'photo', embedComponent: ImageEmbedComponent },
]
const blocks: SpecialCodeBlockMapping[] = [{ codeInfo: 'mermaid', mount: (el, { codeContent }) => renderMermaid(el, codeContent) }]
```

An embed re-renders when one of its props changes or its function or component is a different one. A link list rebuilt with new but equal objects keeps the rendered embeds. Keep one function per kind of embed, not a new closure per rebuild. Components need the Vue layer (`<Editor>`, or `vueRenderers()`); in a CodeMirror-only editor, use `mount`.

### Your own Markdown syntax

`<Editor :markdown="{ extensions }">` adds Lezer Markdown syntax ([`MarkdownConfig`](https://github.com/lezer-parser/markdown#user-content-markdownconfig)s) to the editor's own, which is CommonMark, GFM and Obsidian's. Callouts and table cells parse the same, as do `useEditorUtils().getDocAst()` and `parseMarkdownToAST(text, options)` when given the same options. Changing the object reparses the note, so keep one per configuration, outside the template.

A node is only parsed; drawing it is up to an extension. To draw it inside callouts and table cells too, provide that extension through `nestedExtensions` as well:

```ts
import type { MarkdownConfig } from '@lezer/markdown'
import { nestedExtensions, type MarkdownOptions } from '@type32/codemirror-rich-obsidian-editor'

/** `{{name}}`: a template variable. */
const variable: MarkdownConfig = {
	defineNodes: [{ name: 'Variable' }],
	parseInline: [{
		name: 'Variable',
		parse(cx, next, pos) {
			if (next !== 123 /* { */ || cx.char(pos + 1) !== 123) return -1
			const end = cx.slice(pos, cx.end).indexOf('}}')
			return end > 2 ? cx.addElement(cx.elt('Variable', pos, pos + end + 2)) : -1
		},
	}],
}
export const markdown: MarkdownOptions = { extensions: [variable] }
// A ViewPlugin decorating `Variable` nodes (see the playground's `extensions/index.ts`), in the note and nested editors.
export const variables = [variableHighlight, nestedExtensions.of(variableHighlight)]
```

```vue
<Editor v-model="doc" :markdown="markdown" :extensions="[variables]" />
```

### Collaboration

The editor works with a CRDT binding such as [y-codemirror.next](https://github.com/yjs/y-codemirror.next). It doesn't ship one: the binding, the provider and who is connected are yours.

```vue
<script setup lang="ts">
import * as Y from 'yjs'
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next'
import { keymap } from '@codemirror/view'
import { Prec, Transaction } from '@codemirror/state'
import { bodyLineAfter, listRenumbering } from '@type32/codemirror-rich-obsidian-editor'

const ytext = ydoc.getText('note')
const undoManager = new Y.UndoManager(ytext)
// One peer renumbers lists: here the one with the lowest client id among those connected.
const isLeader = () => Math.min(...provider.awareness.getStates().keys()) === ydoc.clientID

// Built once per document, never inside a `computed`: a new `yCollab` per render breaks undo.
const extensions = [
	yCollab(ytext, provider.awareness, { undoManager }),
	Prec.highest(keymap.of(yUndoManagerKeymap)),
	listRenumbering.of(() => isLeader()),
	bodyLineAfter.of(tr => !!tr.annotation(Transaction.userEvent)),
]
const doc = ref(ytext.toString())
</script>

<template>
	<Editor v-model="doc" :extensions="extensions" :history="false" />
</template>
```

- **`:history="false"`** leaves undo to the binding's undo manager, so each peer undoes only its own edits. CodeMirror's history would undo other people's text. Undo in a table cell goes to whatever the note binds, so it reaches the undo manager too.
- **One peer renumbers lists.** Two peers renumbering the same list both write their fix, and both survive the merge (`4.4. three`). `listRenumbering` takes a function: true on one peer, for its own edits and after the others' changes (its fixes are sent like any edit), and `false` on the rest.
- **`bodyLineAfter`**: a note that is only frontmatter gets an empty line to type on. Accept only this peer's own edits, so two peers don't both add one when a change makes the note end at its frontmatter.
- **Properties, tables and `v-model` write only what changed.** A property edited on one peer and another property on the other merge into one frontmatter. A column added while someone types in a cell keeps the table and the text: the new column's padding goes after the cell's spaces, not against its text. Prefer writing the `Y.Text` over `v-model`, but writing `v-model` doesn't move what others typed.
- **Pass stable arrays** for `internal-link-map`, `special-code-block-map` and `extensions`, not literals in the template. A new array reconfigures the editor, and the reconfigure redraws tables, so a cell being typed in loses focus. This applies without collaboration too.
- **Not yet:** a remote cursor in the frontmatter is drawn at the start of the first body line, and cursors inside tables and callouts aren't drawn.

## Rendering notes with comark

For reading views, published pages and chat messages, `/comark` is a [comark](https://comark.dev) plugin that parses Obsidian's syntax with the editor's rules. A test runs the same notes through both parsers and checks they find the same links, embeds, tags, highlights, callouts and tasks.

```shell
bun add comark
```

```ts
import { parseMarkdown } from 'comark'
import math from 'comark/plugins/math'
import { ofm } from '@type32/codemirror-rich-obsidian-editor/comark'

const doc = await parseMarkdown(note, {
	plugins: [math(), ofm({
		// Extra attributes for each link and embed, e.g. from your `InternalLink`s.
		resolveLink: target => {
			const link = links.find(l => l.name === target || l.filePath === target)
			return link && { href: `/notes/${link.referenceId}`, referenceId: link.referenceId }
		},
	})],
})
```

| Markdown | Node |
|---|---|
| `[[Note#Heading\|Alias]]` | `['wikilink', { target, subpath?, display?, ...resolveLink }, text]` |
| `![[Picture.png\|300]]` | `['internal-embed', { target, subpath?, display?, ...resolveLink }]` |
| `==text==` | `['mark', {}, ...]` |
| `#tag/sub` | `['hashtag', { tag: 'tag/sub' }, '#tag/sub']` |
| `> [!tip]- Title` | `['callout', { type, metadata?, fold? }, ['callout-title', {}, ...], ['callout-content', {}, ...]]` (no title: the type, capitalised) |
| `- [/] task` | `['li', { class: 'task-list-item', 'data-task': '/' }, ['input', { type: 'checkbox', ... }], ...]`, any status |
| `text ^block-id` | `blockId: 'block-id'` on the paragraph or list item |
| `%%comment%%` | nothing |

Map the new tags to your components (`<Markdown :components="{ wikilink: NoteLink, 'internal-embed': NoteEmbed, callout: Callout }">` in `@comark/vue`). Unmapped ones render as elements of that name. Math and footnotes are comark's own plugins (`math()`, `footnotes()`). One difference from Obsidian is comark's own: `[text]` alone is a span (rendered without the brackets) rather than literal text.

**Notes from other people** (shared vaults, collaborators, published pages):
- comark rejects a note whose frontmatter isn't valid YAML (`YAMLException`); catch it and render the note without its frontmatter, or show it as text. The editor shows such frontmatter as source.
- Rendering math with KaTeX: its `maxExpand` limits expansions, not their size, so a few `\def` lines can expand to millions of glyphs and crash the tab. The editor maps the definers (`\def`, `\gdef`, `\edef`, `\xdef`, `\let`, `\futurelet`, `\newcommand`, `\renewcommand`, `\providecommand`, `\DeclareMathOperator`) to plain text through KaTeX's `macros` option; do the same in your math component.
- Links keep whatever URL the note has; comark's renderer drops `javascript:` and similar schemes. The editor never follows a link itself: `external-link-click` hands you the raw URL, so check its scheme before opening it.

## Extensions

Extensions are plain CodeMirror `Extension`s passed through the `extensions` prop. The prop is reactive: change the array and the editor reconfigures in place. `[]` is an empty extension, so toggling one off is a ternary:

```vue
<script setup lang="ts">
import { blockDragHandle, selectionToolbar, slashMenu } from '@type32/codemirror-rich-obsidian-editor/ext'

const showToolbar = ref(true)
const extensions = computed(() => [
	showToolbar.value ? selectionToolbar() : [],
	slashMenu(),
	blockDragHandle(),
])
</script>

<template>
	<Editor v-model="doc" :extensions="extensions" />
</template>
```

Entry points:
- `@type32/codemirror-rich-obsidian-editor/ext`: default extensions.
- `@type32/codemirror-rich-obsidian-editor/ext/ai` (+ `/ext/ai/tools` for servers): the opt-in AI assistant; needs the optional peers `ai`, `@ai-sdk/vue` and `@ai-sdk/openai-compatible`.
- `@type32/codemirror-rich-obsidian-editor/kit`: the authoring API those defaults are built on (Vue overlays, actions, and the core's commands and queries again). A default extension imports nothing a user extension can't.
- `@type32/codemirror-rich-obsidian-editor`: the core alone, for extensions that don't use Vue: facets, commands, queries, `nestedExtensions`, the renderers, and every type.

### Selection toolbar

A formatting bar centred above the selection. It appears after a mouse selection is released or a keyboard selection settles (150 ms), only for selections inside a single paragraph or heading. It never appears in code blocks, tables, frontmatter, or across blocks.

```ts
selectionToolbar() // default: [['bold', 'italic', 'strikethrough', 'highlight'], ['link', 'wikilink']]
selectionToolbar({ items: ['bold', 'italic'] }) // flat list = one group
selectionToolbar({ items: [['bold'], ['link', myAction]] }) // nested arrays = separated groups
selectionToolbar({ items: [] }) // only contributed items (see below); hidden if there are none
```

Built-in action ids: `bold`, `italic`, `strikethrough`, `highlight`, `link` (`[text](url)` via an inline URL input; on an existing link it edits the URL, and an empty URL removes the link), `wikilink` (`[[text]]`).

### Slash menu

Type `/` at the start of a line or after a space (outside code, math, and frontmatter) to open a block menu below it.
- **Filtering:** typing filters by label, id, and keywords (`/h1`, `/todo`, `/latex`).
- **Keys:** ↑/↓ select, Enter or Tab runs, Escape closes.
- **Closing:** it also closes when nothing matches or the cursor leaves the `/…` text.
- **Running an item:** the `/query` text is removed and the action runs on that line. Line types (headings, lists, quote, callout) replace the line's current block prefix. Multi-line blocks (code, math, table, divider) replace an empty line or go below a filled one.

```ts
slashMenu() // default: [[paragraph, heading1–3], [bulletList, orderedList, taskList], [quote, callout, codeBlock, mathBlock, table, divider]]
slashMenu({ items: [['heading1', 'heading2'], ['codeBlock', myAction]] })
```

Contribute items from another extension with `slashItems.of([...])`. Only actions with `run` are listed.

### Block drag handle

`blockDragHandle()` shows a grip left of the hovered block, and of the fold arrows.

**What counts as a block:** a paragraph, heading, code block, math block, table, divider, quote, or callout, each moved as a whole; or a list item, which moves with its nested children. Frontmatter is pinned.

**Dragging:**
- A line marks where the block will land. Escape cancels.
- List item onto list item: it becomes a sibling, re-indented and taking the target list's marker and its tight/loose spacing.
- Anything else moves between top-level blocks, and blank lines are padded so neighbouring paragraphs, quotes, or callouts never merge.
- Ordered lists on both ends are renumbered. Every move is a single undo step.

**Clicking** (without dragging) opens Move up / Move down / Delete. Up and down swap with the neighbouring sibling and are disabled at a boundary (the first or last item of a list, or next to frontmatter).

Known limits: dragging doesn't auto-scroll near the edges (the mouse wheel still scrolls), and drops always land as a sibling (there's no nesting by horizontal offset).

### AI assistant

`aiAssistant()` from `@type32/codemirror-rich-obsidian-editor/ext/ai`. AI here only ever **proposes**:
- **Nothing appears unless invoked.** The entry points are the selection toolbar's **Ask AI** button, the slash menu's AI items (Ask AI, Continue writing, Outline, Brainstorm ideas), and `Mod-j`. There's no ghost text or auto-suggest.
- **Every result opens in a floating preview** over its target text. Rewrites show a word diff; you can edit the result, refine the instruction and re-run, Retry, or Discard (Esc).
- **Only Accept (⌘/Ctrl+Enter) writes**, as one undo step tagged `userEvent: 'input.ai'`. The library stores nothing about AI in the document; filter `tr.isUserEvent('input.ai')` if your app wants provenance.
- **If the target text changes while a preview is open**, Accept is disabled until you Retry.
- **Brainstorm results are notes, not edits:** Insert below or Copy, never Accept.

It needs the optional peers `ai`, `@ai-sdk/vue` and `@ai-sdk/openai-compatible` (`bun add ai @ai-sdk/vue @ai-sdk/openai-compatible`). Without them, `/ext/ai` resolves to a stand-in with the same exports: `aiAssistant()` logs a warning and adds nothing, so the editor keeps working.

#### Choosing the endpoint

Point it at any OpenAI-compatible API: Ollama, LM Studio, vLLM, OpenRouter, OpenAI, and so on. Two ways:

**Server (default; the key stays on the server).** Configure it in `nuxt.config`:

```ts
export default defineNuxtConfig({
	modules: ['@type32/codemirror-rich-obsidian-editor/nuxt'],
	cmOfmEditor: {
		ai: { baseURL: 'http://localhost:11434/v1', model: 'llama3.2' }, // + apiKey?, headers?
	},
})
```

- Each field can be overridden per environment: `NUXT_CM_OFM_EDITOR_AI_BASE_URL`, `NUXT_CM_OFM_EDITOR_AI_MODEL`, `NUXT_CM_OFM_EDITOR_AI_API_KEY`.
- The module serves `POST /api/_cm-editor/ai` (`AI_ROUTE`), which `aiAssistant()` uses by default. It streams from your endpoint through ai-sdk's `useCompletion` / `streamText`.
- **The route is public, like any API route.** Guard it with your auth middleware, or set `ai.route: false` and serve your own route (then pass `aiAssistant({ api })`). It accepts `{ prompt, preset, mode, ...body }` and answers with `toUIMessageStreamResponse()`.

**Browser (bring your own key, SPA, local models).** The browser calls the endpoint directly, and `endpoint` overrides `api`:

```ts
aiAssistant({ endpoint: { baseURL: 'http://localhost:11434/v1', model: 'llama3.2' } }) // + apiKey?, headers?
```

- Anyone using the page can read `apiKey`, so use this for local models or keys your users enter themselves.
- The endpoint must allow the page's origin (CORS). Ollama allows `localhost` origins by default; set `OLLAMA_ORIGINS` for others.
- `endpoint.fetch` replaces the transport, e.g. a desktop app (Tauri, Electron) routing requests through its native side so the key never enters the page: leave `apiKey` unset and add it there. `endpoint.system` is a system prompt sent with every request (browser mode only; on the server, wrap the model in your own route).

```ts
aiAssistant({ endpoint: { baseURL, model, fetch: nativeFetch, system: 'Answer in British English.' } })
```

#### Options

```ts
aiAssistant() // module route, toolbar + slash items, Mod-j
aiAssistant({
	api: '/api/rewrite', headers: { authorization: token }, body: { documentId }, // server mode: your route
	presets: { selection: [...selectionPresets, myPreset], cursor: cursorPresets },
	toolbar: false, slash: true, shortcut: 'Mod-Shift-a', // shortcut: false = none
})
```

An `AiPreset` is `{ id, label, icon?, keywords?, instruction, mode? }`. The `mode` says where the result goes:
- `replace`: the default with a selection.
- `insert`: inline at the cursor; the default without a selection.
- `block`: its own block at the cursor line.
- `reference`: shown only.

`openAi(view, preset?)` opens the panel from your own buttons.

#### Chat

**Chat lives in your app; the editor supplies the tools.** `editorTools` (from `/ext/ai/tools`, server-safe, imports only `ai`) are `readDocument`, `readSelection`, `proposeEdit({ find, replace })`, and `proposeInsert({ text, after? })`. They have no `execute`: tool calls reach the browser, where `runEditorTool` shows proposals in the same preview.
- A call resolves `{ status: 'accepted' | 'rejected', text? }` once the user decides, so the model learns the outcome.
- `find` and `after` must match the document exactly once; otherwise the model gets an `{ error }` telling it to quote more text.
- Several proposals queue up ("1 of 3").

```ts
// server/api/chat.post.ts: `useEditorAiModel()` (auto-imported) is the model at `cmOfmEditor.ai`.
import { convertToModelMessages, streamText } from 'ai'
import { editorTools } from '@type32/codemirror-rich-obsidian-editor/ext/ai/tools'

export default defineEventHandler(async (event) => {
	const { messages } = await readBody(event)
	return streamText({ model: useEditorAiModel(), messages: await convertToModelMessages(messages), tools: editorTools }).toUIMessageStreamResponse()
})
```

```ts
// client
import { Chat } from '@ai-sdk/vue'
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai'
import { isEditorTool, runEditorTool } from '@type32/codemirror-rich-obsidian-editor/ext/ai'

const chat = new Chat({
	transport: new DefaultChatTransport({ api: '/api/chat' }),
	sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
	onToolCall({ toolCall }) {
		if (!isEditorTool(toolCall)) return
		// Don't await inside onToolCall: the result arrives when the user accepts or rejects.
		runEditorTool(editor.value.view, toolCall).then(output =>
			chat.addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output }))
	},
})
```

The playground sets `cmOfmEditor.ai` to a local Ollama, and has a switch that calls it from the browser instead.

Known limits:
- Context is fixed windows (about 1500 characters before the target and 500 after, cut to whole blocks).
- `readDocument` returns the whole document.
- The diff is word-level, not markdown-aware.
- There's no AI entry in the block menu yet.

### Table of contents

There's no built-in UI; the outline is data for your sidebar.
- `headingsField` keeps the top-level ATX headings (`{ level, text, from }[]`) current as the document and its syntax tree change.
- `headings(state)` reads them, from the field when it's configured.
- `headingAt(state, pos)` is the section containing `pos`.

```ts
import { EditorView } from '@codemirror/view'
import { headingsField, type Heading } from '@type32/codemirror-rich-obsidian-editor/kit'

const outline = ref<Heading[]>([])
const extensions = [headingsField, EditorView.updateListener.of(u => { outline.value = u.state.field(headingsField) })]

function jumpTo(view: EditorView, h: Heading) {
	view.dispatch({ selection: { anchor: h.from }, effects: EditorView.scrollIntoView(h.from, { y: 'start' }) })
	view.focus()
}
```

**Breaking:** `useDocumentUtils().getTableOfContents(text)` now returns the same `Heading[]` (with `from` instead of `node: SyntaxNode`), and the `TocEntry` type is gone. Headings inside quotes and lists are no longer included, and closing `#`s are dropped from `text`.

### Labels / localization

Every visible string of the ready-made extensions goes through `editorLabels` (from `/kit`). Pass only the keys you translate; the rest stay English. Values merge per key and, as with other single-value options here, the first (highest-precedence) value wins, so `Prec.high(editorLabels.of(...))` overrides a plain one.

```ts
import { editorLabels } from '@type32/codemirror-rich-obsidian-editor/kit'

const extensions = computed(() => [selectionToolbar(), slashMenu(), aiAssistant(), editorLabels.of({ bold: '粗体', 'ui.ai.accept': '接受' })])
```

Action labels are keyed by action id, custom actions included (`resolveActions(entries, state)` applies them):
- Formatting: `bold`, `italic`, `strikethrough`, `highlight`, `link`, `wikilink`
- Blocks: `paragraph`, `heading1`, `heading2`, `heading3`, `bulletList`, `orderedList`, `taskList`, `quote`, `callout`, `codeBlock`, `mathBlock`, `table`, `divider`
- Block menu: `moveUp`, `moveDown`, `delete`
- AI: `askAi`, and the preset ids `improve`, `fix`, `shorten`, `expand`, `simplify`, `continue`, `outline`, `brainstorm` (your own presets by their `id`). Instructions sent to the model stay as written.

UI strings:

| Key | English |
| --- | --- |
| `ui.blockHandle` | Drag to move block, click for options |
| `ui.linkPlaceholder` | Paste a link… |
| `ui.linkApply` / `ui.linkRemove` | Apply link / Remove link |
| `ui.ai.suggestedEdit` / `ui.ai.suggestedInsertion` | Suggested edit / Suggested insertion |
| `ui.ai.count` | {n} of {total} |
| `ui.ai.thinking` | Thinking… |
| `ui.ai.stale` | The text changed since this was generated. Retry to use the current text. |
| `ui.ai.staleTool` | The text changed since this was suggested. |
| `ui.ai.instructionPlaceholder` | Ask AI to… |
| `ui.ai.refinePlaceholder` | Refine, e.g. “more formal” |
| `ui.ai.accept`, `ui.ai.discard`, `ui.ai.retry`, `ui.ai.stop` | Accept, Discard, Retry, Stop |
| `ui.ai.edit`, `ui.ai.done`, `ui.ai.copy`, `ui.ai.insertBelow` | Edit, Done, Copy, Insert below |
| `ui.properties.add`, `ui.properties.addField`, `ui.properties.name`, `ui.properties.deleteFrontmatter` | Add property, Add field, Property name, Delete frontmatter |
| `ui.properties.empty`, `ui.properties.remove`, `ui.properties.typeMenu` | Empty, Remove, Property type |
| `ui.properties.type.text` … `.list`, `.number`, `.checkbox`, `.date`, `.datetime`, `.tags`, `.aliases`, `.object`, `.unknown` | Text, List, Number, Checkbox, Date, Date & time, Tags, Aliases, Object, Unknown |
| `ui.table.insertRowAbove`, `.insertRowBelow`, `.deleteRow` | Insert row above, Insert row below, Delete row |
| `ui.table.insertColumnLeft`, `.insertColumnRight`, `.deleteColumn` | Insert column left, Insert column right, Delete column |
| `ui.table.alignLeft`, `.alignCenter`, `.alignRight`, `.alignDefault`, `.clearCell` | Align left, Align center, Align right, Default alignment, Clear cell |
| `ui.table.addRow`, `.addColumn`, `.dragRow`, `.dragColumn` | Add row below, Add column to the right, Drag to reorder row, Drag to reorder column |
| `ui.codeBlock.copy`, `ui.callout.edit` | Copy, Edit this block |

No key is both a label and a prefix of other keys, so the labels can live in nested i18n files (`ui.properties.typeMenu` is the type menu's title; `ui.properties.type.*` are the type names).

In your own components, `label(state, key, fallback)` reads the same facet.

`<Editor placeholder>` and `<CodeEditor placeholder>` set the text shown while empty.

Notes in any script work as in Obsidian: tags (`#标签`, `#日本語/サブ`, `#тег`), links, embeds, callout titles, block ids and the comark plugin. Link search ignores case and accents (`cafe` finds "Café"), but keeps marks that tell letters apart (ゲ and ケ).

### Writing your own

```ts
import { vueOverlay, type EditorAction } from '@type32/codemirror-rich-obsidian-editor/kit'
import { toolbarItems } from '@type32/codemirror-rich-obsidian-editor/ext'
import WordCount from './WordCount.vue'

// A Vue component mounted once per editor, receiving `editor: EditorContext` as a prop.
export const wordCount = vueOverlay(WordCount)

// Add a button to the default toolbar without touching its config.
const uppercase: EditorAction = {
	id: 'uppercase', label: 'Uppercase', icon: 'i-lucide-case-upper',
	run: (view) => {
		const { from, to } = view.state.selection.main
		view.dispatch({ changes: { from, to, insert: view.state.sliceDoc(from, to).toUpperCase() } })
	},
}
export const uppercaseButton = toolbarItems.of([uppercase])
```

Rules that keep extensions hot-pluggable:
- **Create plugins at module level.** `vueOverlay(...)`, `ViewPlugin`s and `StateField`s must be module constants. CodeMirror keeps a plugin alive across reconfigures only while the *same* plugin object stays in the config. A fresh call inside a `computed` remounts it on every change.
- **Pass per-use options through a `Facet`.** `myFacet.of(options)` can be a new value on every render. That's how `selectionToolbar({ items })` updates without remounting.
- **Overlay components get `editor: EditorContext`**: `{ view, state, update, focused }`. `state` and `update` are shallow refs replaced on every view update. Watch `update` with `flush: 'sync'` if you need every update rather than the last one per tick.
- **Overlays most editors never show can mount lazily:** `vueOverlay(component, state => …)` mounts the first time the condition holds (the `[[` popover does this, so table cells, each a nested editor, don't each mount one).
- **Component-mounted UI sees the full Vue tree.** Overlays and widgets render with the Editor's app context *and* its ancestors' provides, so Nuxt UI components that need `<UApp>` (tooltips, toasts) work.
- **Nested editors get only what you hand them.** Callout titles and bodies and table cells are editors too, built from the live preview and the editor's mappings and labels, not from your `extensions`. Whatever should also work inside them (a decoration, a syntax highlight, a renderer) goes through `nestedExtensions.of(extension)` (from the root) as well. They pass it on to their own nested editors, so a table inside a callout gets it. Menus and overlays don't belong there: they would run once per cell.

`EditorAction` (`{ id, label, icon?, kbds?, keywords?, color?, run?, panel?, isActive?, isEnabled? }`) is the shared item model. `panel` is a component rendered in place of the action's button (props `{ editor, close }`) for actions that need input, like `link`. `color` (e.g. `'error'`) tints the item in menus.

The kit also exports what the built-ins are made of:
- **Inline commands:** `toggleMark(type)`, `toggleWikilink`, `setLink(url)`
- **Block commands:** `setLinePrefix(prefix)`, `insertBlock(before, after?)`, `blockInsertion(state, pos, before, after?)` (the same insertion as a transaction spec), `moveBlock(block, dir)`, `moveBlockTo(block, target, side)`, `deleteBlock(block)`
- **Queries:** `markAt`, `linkAt`, `wikilinkAt`, `formattableRange`, `blockAt`, `dropTarget`, `canMoveBlock`, `headings`, `headingAt`, `headingsOf(tree, doc)`
- **Surfaces:**
  - `defineItemsFacet()`, to build your own contribution point like `toolbarItems`/`slashItems`
  - `resolveActions(entries, state?)` (with `state`, labels from `editorLabels`), `filterActions`
  - `editorLabels`, `label(state, key, fallback)`: see [Labels / localization](#labels--localization)
  - `ActionList`, the menu component used by the slash and block menus
  - `virtualAnchor`, `floatingContent`, `keepEditorFocus`
- **Helpers:** `mountVueComponent`, `mouseSelectingField`

Ship `.vue` files in an extension? Style them with Nuxt UI props or your own CSS. Tailwind v4 doesn't scan `node_modules`, so utility classes inside a published package won't be generated in the host app.

### Plugin surface

What extensions can build on, beyond the exports listed above. All of it may still change before 1.0; renames will be listed in the release notes.
- **Syntax tree nodes**, beyond CommonMark and GFM:
  - `InternalLink` (`InternalMark`, `InternalPath`, `InternalSubpath`, `InternalDisplay`) and `Embed` (`EmbedMark`, then an `InternalLink`)
  - `HashtagTag` (`HashtagTagMark`, `HashtagTagLabel`)
  - `Callout` (`CalloutMark`, `CalloutType`, `CalloutFoldMark`, `CalloutTitle`)
  - `TexBlock`, `TexInline` (`TexMarker`)
  - `Task` (`TaskMarker`)
  - `YAMLFrontMatter` (`YAMLMarker`, `YAMLContent`)
  - `Mark` (`MarkMarker`; highlight), `Comment` (`CommentMarker`), `Footnote` (`FootnoteLabel`, `FootnoteMark`), `FootnoteReference`
- **Facets:** `internalLinkMapFacet`, `specialCodeBlockMapFacet`, `editorLabels`, `customBracketClosingConfig`, `contextMenuSize`, `listRenumbering`, `bodyLineAfter`, `nestedExtensions`, `tableRenderer`, `propertiesRenderer`, `componentMounter`, `searchOptionsFacet`, `forceSource` (ranges shown as Markdown source as if the selection touched them, in any view: blocks containing one drop their widget, syntax in one stays visible; for marks you draw over the text, e.g. `forceSource.compute([field], s => s.field(field).ranges)`); `/ext`'s `toolbarItems` and `slashItems`.
- **State fields:** `headingsField`, `linkQueryField`, `mouseSelectingField`.
- **CSS classes:** the rendered constructs (`.cm-callout-widget` with Obsidian's `.callout`, `.callout-title`, `.callout-content`; `.cm-table-widget`; `.cm-properties`, `.cm-property`; `.cm-embed-widget`, `.cm-image-embed`; `.cm-codeblock`; `.cm-task-line`; `.cm-link`, `.cm-clickable-link`; `.cm-math`), the menus (`.cm-menu`, `.cm-link-suggest*`, `.cm-action-list*`), and the CSS variables in this README. The rest of `editor.css` is internal.

## Known Issues
- `[text]` without a link target is styled as a link, unlike in Obsidian.
- Tables are widget-only: the markdown source is never shown (unless a `forceSource` range is in the table). Each cell renders like the note (links, tags, math). Click a cell to edit it with live preview; every keystroke is written into that cell's text in the source, and the table is not re-padded. Keys follow Obsidian: Tab/Shift-Tab and Enter move between cells (adding a row at the end), ↑/↓/←/→ cross cell edges and leave the table, and Escape returns to the note. Right-click for a Nuxt UI context menu with insert/delete row & column, alignment and clear cell; drag the `⋮⋮` handles to reorder rows/columns. Malformed tables (bad delimiter row) fall back to plain text so they can be repaired.
- Math can't define macros: `\def`, `\newcommand` and the other definers render as red text. In KaTeX a few defining lines can expand to millions of glyphs and crash the tab, and a note's math may come from anyone it's shared with. Obsidian (MathJax) allows them.
- Typing costs about 1 ms a keystroke in a 1,000-line note, 10 ms at 10,000 lines and 30 ms at 50,000 (measured in Chrome on an M-series Mac).
- About 100 KB of `==`, `[](` or `a**` in a single paragraph makes each keystroke take seconds: Lezer matches those delimiters in quadratic time. Ordinary notes never get close.
- Deleting a blank first line above `---` frontmatter leaves it drawn as rules until that block is edited again or the note reopens (Lezer reuses the old parse there).

### Resolved
- ~~Rendered block replacement recomputes all regions on every operation.~~ Every prose plugin now goes through `createProsePlugin`: inline decorations are viewport-scoped and patch only changed lines; block decorations (callouts, tables, embeds, math and code blocks) rebuild only the blocks an edit or selection change touches.
- ~~Marks reveal on `mousedown`; Obsidian reveals on `mouseup`.~~ Decoration rebuilds are suspended while drag-selecting and run once on release.
- ~~Nested callouts can lose data / render as a plain quote.~~ Callout bodies render with the editor itself, so nested callouts render as callouts, and clicking reveals the whole source.
- ~~Tables don't render.~~ See above.
- ~~Indents are tabs / list indents are a pain.~~ Indent guides and active-guide highlighting work; the guide-level off-by-one is fixed.
- ~~Task lists don't work.~~ Working.
- ~~Embedded videos/notes/canvases unsupported~~ — `internalLinkMap` lets hosts render embeds with their own components or `mount` functions.
- ~~Mermaid/bases code blocks unsupported~~ — `specialCodeBlockMap` lets hosts render a code-fence language with their own component or `mount` function.
- ~~YAML Frontmatter parsed as raw text~~ — shown as Obsidian's Properties panel (`properties` prop; `false` for raw YAML). `useEditorFrontmatter` still offers get/set/clear helpers.

## Contributions
- To anyone who wants to fork this, **make sure you preserve the original credits and references to the libraries that are used in this project. It means a lot to them and to us.**
- To anyone who wants to fork this project into another framework - such as React, Angular, Svelte, or PHP - **best of luck. We don't have react/solidjs/Angular/Svelte/PHP developers on the team so we can't help with that. This project is developed is mostly just Vue/Nuxt in mind.**

PS: You may notice some inconsistencies in the use of pronouns in the README.md: it's not written using AI. It's just my weird writing style.
