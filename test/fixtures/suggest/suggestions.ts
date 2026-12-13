// Suggestions (plans/README.md, "Document model"): marks as Yjs item-ID ranges in a side map.
//
// The text (`content`) holds accepted text plus pending insertions, written with no attributes.
// The map (`suggestions`) holds one immutable entry per write, keyed by a fresh nonce:
//   { id, by, name, kind: 'ins' | 'del', at, ranges: [client, clock, len][] }
// A character is pending when its own Yjs ID is in an entry. Membership follows the item, not its position,
// so concurrent edits cannot move a mark onto other text.
import * as Y from 'yjs'
import { z } from 'zod'

export type IdRange = [client: number, clock: number, len: number]
const idRange = z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative(), z.number().int().positive()])
const entrySchema = z.strictObject({
	/** Shared by every entry of one suggestion: a typed word, or both halves of a replacement. */
	id: z.string().min(1).max(32),
	/** The author's subject id (user or guest id), checked by the server. */
	by: z.string().min(1).max(64),
	/** The author's name when the entry was written, checked by the server too: shown on the mark and in the panel. */
	name: z.string().max(200),
	kind: z.enum(['ins', 'del']),
	/** When the suggestion was started (ms since the epoch). */
	at: z.number(),
	ranges: z.array(idRange).min(1).max(10_000),
})
export type Entry = z.infer<typeof entrySchema>
export type Sug = Omit<Entry, 'ranges'>
export type Span = { from: number, to: number, sug: Sug | null }
/** One suggestion as the panel lists it: where it is, and what it inserts and strikes. */
export type Suggestion = Sug & { from: number, to: number, inserted: string, deleted: string }

export const marksOf = (doc: Y.Doc) => doc.getMap<Entry>('suggestions')
export const newSuggestionId = () => Math.random().toString(36).slice(2, 10)
const firstItem = (ytext: Y.Text) => (ytext as unknown as { _start: Y.Item | null })._start

// --- reading the text -------------------------------------------------------------------------------

/** Visible text as runs with their mark. Walks Yjs items; `_start` is internal but stable in Yjs 13. */
export function spans(ytext: Y.Text): Span[] {
	const byClient = new Map<number, { from: number, to: number, sug: Sug }[]>()
	for (const e of marksOf(ytext.doc!).values()) {
		const { ranges, ...sug } = e
		for (const [client, clock, len] of ranges) {
			let list = byClient.get(client)
			if (!list) byClient.set(client, list = [])
			list.push({ from: clock, to: clock + len, sug })
		}
	}
	const out: Span[] = []
	let pos = 0
	const push = (len: number, sug: Sug | null) => {
		const last = out[out.length - 1]
		if (last && (last.sug === sug || (last.sug && sug && last.sug.id === sug.id && last.sug.kind === sug.kind && last.sug.by === sug.by))) last.to += len
		else out.push({ from: pos, to: pos + len, sug })
		pos += len
	}
	for (let item = firstItem(ytext); item; item = item.right) {
		if (item.deleted || !item.countable) continue
		const { client, clock } = item.id
		const hits = (byClient.get(client) ?? []).filter(r => r.from < clock + item!.length && clock < r.to).sort((a, b) => a.from - b.from)
		let c = clock
		for (const h of hits) {
			if (h.from > c) push(h.from - c, null)
			const end = Math.min(h.to, clock + item.length)
			if (end > Math.max(c, h.from)) push(end - Math.max(c, h.from), h.sug)
			c = Math.max(c, end)
		}
		if (clock + item.length > c) push(clock + item.length - c, null)
	}
	return out
}

/** Everything that leaves a note: pending insertions dropped, text marked for deletion kept. */
export function cleanText(ytext: Y.Text): string {
	const s = ytext.toString()
	return spans(ytext).filter(r => r.sug?.kind !== 'ins').map(r => s.slice(r.from, r.to)).join('')
}

/** The pending suggestions in document order, from `spans`. */
export function listSuggestions(ytext: Y.Text, runs = spans(ytext)): Suggestion[] {
	const s = ytext.toString()
	const out = new Map<string, Suggestion>()
	for (const r of runs) {
		if (!r.sug || r.to === r.from) continue
		let found = out.get(r.sug.id)
		if (!found) out.set(r.sug.id, found = { ...r.sug, from: r.from, to: r.to, inserted: '', deleted: '' })
		found.to = r.to
		if (r.sug.kind === 'ins') found.inserted += s.slice(r.from, r.to)
		else found.deleted += s.slice(r.from, r.to)
	}
	return [...out.values()]
}

/** IDs of the visible characters in [from, to) that carry no mark. */
export function plainIds(ytext: Y.Text, from: number, to: number): IdRange[] {
	const out: IdRange[] = []
	const pending = spans(ytext).filter(s => s.sug)
	let pos = 0
	for (let item = firstItem(ytext); item && pos < to; item = item.right) {
		if (item.deleted || !item.countable) continue
		for (let i = 0; i < item.length; i++, pos++) {
			if (pos < from || pos >= to || pending.some(s => s.from <= pos && pos < s.to)) continue
			const last = out[out.length - 1], clock = item.id.clock + i
			if (last && last[0] === item.id.client && last[1] + last[2] === clock) last[2]++
			else out.push([item.id.client, clock, 1])
		}
	}
	return out
}

// --- review -----------------------------------------------------------------------------------------

/** Accept (true) or reject (false) one suggestion, or all. Entries written concurrently with new nonces survive. */
export function review(ytext: Y.Text, accept: boolean, id?: string, origin?: unknown) {
	const map = marksOf(ytext.doc!)
	ytext.doc!.transact(() => {
		for (const s of spans(ytext).reverse()) {
			if (!s.sug || (id && s.sug.id !== id)) continue
			if ((s.sug.kind === 'ins') !== accept) ytext.delete(s.from, s.to - s.from)
		}
		for (const [key, e] of [...map.entries()]) if (!id || e.id === id) map.delete(key)
	}, origin)
}

// --- the server check -------------------------------------------------------------------------------

const inRanges = (ranges: IdRange[], client: number, clock: number) => ranges.some(([c, k, l]) => c === client && k <= clock && clock < k + l)

/**
 * Why `update` from `sender` (a suggester whose connection owns the Yjs `clientIds`) is refused on `doc`, or null if allowed.
 * Reads the decoded update against the live document; no copy. Allowed:
 * - new text, written by the sender's clients, every character covered by a new `ins` entry of the sender;
 * - new `del` entries of the sender over visible, unmarked text;
 * - deleting the sender's own pending text, and removing the sender's own entries.
 */
export function checkSuggesterUpdate(doc: Y.Doc, update: Uint8Array, sender: { id: string, name: string }, clientIds: Set<number>): string | null {
	const { structs, ds } = Y.decodeUpdate(update)
	const text = doc.getText('content'), map = marksOf(doc)
	const store = doc.store
	const known = (id: Y.ID) => id.clock < Y.getState(store, id.client)
	const parentOf = (item: Y.Item): unknown => {
		if (typeof item.parent === 'string') return doc.share.get(item.parent)
		if (item.parent) return undefined // nested type: never allowed
		const ref = item.origin ?? item.rightOrigin
		if (!ref) return undefined
		if (known(ref)) return (Y.getItem(store, ref) as Y.Item).parent
		const sibling = structs.find(s => s.id.client === ref.client && s.id.clock <= ref.clock && ref.clock < s.id.clock + s.length)
		return sibling instanceof Y.Item ? parentOf(sibling) : undefined
	}
	const pending = [...map.values()]
	const ownPending = pending.filter(e => e.by === sender.id && e.kind === 'ins').flatMap(e => e.ranges)
	const anyPending = pending.flatMap(e => e.ranges)

	const newText: Y.Item[] = []
	const newEntries: Entry[] = []
	for (const s of structs) {
		if (s instanceof Y.Skip) continue
		if (!clientIds.has(s.id.client)) return 'struct from a client the sender does not own'
		if (!(s instanceof Y.Item)) return 'unexpected struct'
		const parent = parentOf(s)
		if (parent === text) {
			if (!(s.content instanceof Y.ContentString)) return 'non-text content in the note'
			newText.push(s)
		}
		else if (parent === map && s.parentSub && s.content instanceof Y.ContentAny) {
			if (map.has(s.parentSub)) return 'overwrites an entry'
			const parsed = entrySchema.safeParse(s.content.getContent()[0])
			if (!parsed.success || parsed.data.by !== sender.id || parsed.data.name !== sender.name) return 'bad entry'
			newEntries.push(parsed.data)
		}
		else return 'writes outside the note and its suggestions'
	}
	const newIns = newEntries.filter(e => e.kind === 'ins').flatMap(e => e.ranges)
	for (const item of newText)
		for (let i = 0; i < item.length; i++)
			if (!inRanges(newIns, item.id.client, item.id.clock + i)) return 'insert without own ins entry'
	for (const e of newEntries) {
		if (e.kind === 'ins') {
			for (const [c, k, l] of e.ranges)
				for (let i = 0; i < l; i++) if (!newText.some(t => t.id.client === c && t.id.clock <= k + i && k + i < t.id.clock + t.length)) return 'ins entry over text not written by this update'
		}
		else {
			for (const [c, k, l] of e.ranges)
				for (let i = 0; i < l; i++) {
					const id = Y.createID(c, k + i)
					if (!known(id)) return 'del entry over unknown text'
					const item = Y.getItem(store, id) as Y.Item
					if (item.deleted || item.parent !== text || inRanges(anyPending, c, k + i)) return 'del entry over text that is not visible accepted text'
				}
		}
	}
	let error: string | null = null
	ds.clients.forEach((dels, client) => {
		for (const d of dels) {
			for (let clock = d.clock; clock < d.clock + d.len && !error; clock++) {
				const id = Y.createID(client, clock)
				if (!known(id)) {
					if (!clientIds.has(client)) error = 'deletes unknown content'
					continue
				}
				const item = Y.getItem(store, id) as Y.Item
				if (item.deleted) continue
				if (item.parent === text) {
					if (!inRanges(ownPending, client, clock)) error = 'deletes text that is not own pending insertion'
				}
				else if (item.parent === map) {
					if (!item.parentSub || map.get(item.parentSub)?.by !== sender.id) error = 'removes another person\'s entry'
				}
				else error = 'deletes outside the note'
			}
		}
	})
	return error
}
