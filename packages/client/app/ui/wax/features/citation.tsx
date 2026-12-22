// #region import
import {
  DOMParser,
  Fragment,
  type Node,
  type NodeSpec,
  type ResolvedPos,
} from 'prosemirror-model'
import { isHistoryTransaction } from 'prosemirror-history'
import { liftListItem } from 'prosemirror-schema-list'
import {
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type PluginView,
  type Transaction,
} from 'prosemirror-state'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Checkbox, Input, Radio, type InputRef } from 'antd'
import { sanitize } from 'isomorphic-dompurify'
import { debounce } from 'lodash'
import {
  Decoration,
  DecorationSet,
  type EditorView,
  type NodeViewConstructor,
} from 'prosemirror-view'
import i18next from 'i18next'
import { useTranslation } from 'react-i18next'
import striptags from 'striptags'
import { grid, th, uuid } from '@coko/client'
import styled, { css, type RuleSet } from 'styled-components'

import {
  Check,
  Delete,
  Edit,
  Plus,
  Reference,
  Search,
  Swap,
  Warning,
} from '../../base/Icons'
import type { BadgeVariant } from '../../shared/_constants'
import Badge from '../../shared/Badge'
import Button from '../../shared/Button'
import Spinner from '../../shared/Spinner'
import ButtonGroup from '../../shared/ButtonGroup'
import Modal from '../../shared/Modal'
import {
  Overlay,
  overlayFocus,
  serialize,
  useWax,
  type WaxFeature,
} from '../editor'
// #endregion import

const I18N_PREFIX = 'waxEditor.citation'

// #region nodes
const parseCitationItems = (value: string | null): CalloutItem[] => {
  try {
    const items: unknown = JSON.parse(value ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

const calloutNode: NodeSpec = {
  group: 'inline',
  content: 'text*',
  inline: true,
  atom: true,
  attrs: {
    id: { default: '' },
    class: { default: 'callout' },
    citationItems: { default: [] },
    citationCalloutText: { default: '[?]' },
  },
  parseDOM: [
    {
      tag: 'span.callout',
      getAttrs: (dom: HTMLElement) => ({
        id: dom.getAttribute('id') || uuid(),
        class: dom.getAttribute('class'),
        citationItems: parseCitationItems(
          dom.getAttribute('data-citationitems'),
        ),
        citationCalloutText:
          dom.getAttribute('data-citationcallouttext') ||
          dom.textContent ||
          '[?]',
      }),
    },
  ],
  toDOM: node => [
    'span',
    {
      class: node.attrs.class,
      id: node.attrs.id,
      'data-citationitems': JSON.stringify(node.attrs.citationItems),
      'data-citationcallouttext': node.attrs.citationCalloutText,
    },
    0,
  ],
}

const referenceNode: NodeSpec = {
  content: 'inline*',
  group: 'block',
  attrs: {
    class: { default: 'ref' },
    refId: { default: '' },
    valid: { default: false },
    needsReview: { default: false },
    needsValidation: { default: true },
    structure: { default: {} },
    originalText: { default: '' },
    possibleStructures: { default: {} },
    citationNumber: { default: '' },
  },
  parseDOM: [
    {
      tag: 'p.ref',
      getAttrs: (dom: HTMLElement) => ({
        class: dom.getAttribute('class'),
        refId: dom.getAttribute('id') || uuid(),
        valid: dom.getAttribute('data-valid') === 'true',
        needsValidation: dom.getAttribute('data-needs-validation')
          ? dom.getAttribute('data-needs-validation') === 'true'
          : true,
        needsReview: dom.getAttribute('data-needs-review') === 'true',
        structure: JSON.parse(dom.getAttribute('data-structure') || '{}'),
        possibleStructures: JSON.parse(
          dom.getAttribute('data-possible-structures') || '{}',
        ),
        originalText: dom.getAttribute('data-original-text') || '',
        citationNumber: dom.getAttribute('data-citation-number') || '',
      }),
    },
  ],
  toDOM: node => {
    const attrs = {
      class: node.attrs.class,
      'data-valid': node.attrs.valid,
      'data-needs-validation': node.attrs.needsValidation,
      'data-needs-review': node.attrs.needsReview,
      'data-original-text': node.attrs.originalText,
      'data-citation-number': node.attrs.citationNumber,
      id: node.attrs.refId || uuid(),
    }

    if (node.attrs.structure) {
      attrs['data-structure'] = JSON.stringify(node.attrs.structure)
    }

    if (node.attrs.possibleStructures) {
      attrs['data-possible-structures'] = JSON.stringify(
        node.attrs.possibleStructures,
      )
    }

    return ['p', attrs, 0]
  },
}
// #endregion nodes

// #region types
export type CalloutItem = { id: string }

type CalloutText = { id: string; text: string }

export type Csl = {
  formattedCitation?: string
  citeHtml?: string
  'citation-number'?: string
  author?: { given?: string; family?: string }[]
  title?: string
  'container-title'?: string
  journalTitle?: string
  doi?: string
  volume?: string
  issue?: string
  page?: string
  issued?: { raw?: string } | string
  [key: string]: unknown
}

export type FormatReference = (
  csl: Csl,
) => Promise<{ formattedCitation: string; citeHtml?: string }>

export type FormatCallouts = (
  references: { items: Record<string, unknown>[] },
  callouts: { citationID: string; citationItems: unknown[] }[],
) => Promise<{
  calloutTexts: CalloutText[]
  orderedReferenceIds: string[]
} | null>

export type ParseReference = (input: { content: string }) => Promise<string>

export type FindReference = (
  text: string,
  useDatacite: boolean,
  noDoi?: boolean,
) => Promise<Csl[] & { matches?: Csl[]; fromCrossref?: boolean }>

type LookupOptions = {
  parseReference?: ParseReference
  findReference?: FindReference
  getDataFromDatacite?: boolean
}

type Structures = {
  original: string
  anyStyle: Csl | ''
  crossRef: Csl[]
  datacite: Csl | []
  custom: Csl | ''
}

type FoundReference = { node: Node; pos: number }

type LookupResult = { attrs: Record<string, unknown>; content?: string }

type Version = { key: string; label: string; csl: Csl | null; html: string }
// #endregion types

// #region reference commands
const listNumberAt = ($pos: ResolvedPos): string => {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth)
    if (node.type.name === 'list_item') return node.attrs.listnumber ?? ''
  }

  return ''
}

const textblocksIn = (state: EditorState): ResolvedPos[] => {
  const { from, to } = state.selection
  const found: ResolvedPos[] = []

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true
    found.push(state.doc.resolve(pos + 1))
    return false
  })

  return found
}

const inList = (state: EditorState): boolean =>
  !!state.selection.$from.blockRange(
    state.selection.$to,
    node => node.firstChild?.type.name === 'list_item',
  )

const liftOutOfLists = (state: EditorState): Transaction => {
  const { tr } = state
  const itemType = state.schema.nodes.list_item
  let current = state

  while (itemType && inList(current)) {
    let lifted: Transaction | undefined

    liftListItem(itemType)(current, next => {
      lifted = next
    })

    if (!lifted) break
    lifted.steps.forEach(step => tr.step(step))
    current = current.apply(lifted)
  }

  return tr.setSelection(Selection.fromJSON(tr.doc, current.selection.toJSON()))
}

export const setReference: Command = (state, dispatch) => {
  const type = state.schema.nodes.reference
  const numbers = textblocksIn(state).map(listNumberAt)
  const tr = liftOutOfLists(state)
  const { from, to } = tr.selection
  let index = 0

  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true
    const citationNumber = numbers[index]
    index += 1
    if (node.type === type) return false

    const $pos = tr.doc.resolve(pos)
    if (!$pos.parent.canReplaceWith($pos.index(), $pos.index() + 1, type))
      return false

    tr.setBlockType(pos, pos + node.nodeSize, type, {
      class: 'ref',
      refId: uuid(),
      ...(citationNumber ? { citationNumber } : {}),
    })

    return false
  })

  if (!tr.docChanged) return false
  dispatch?.(tr.scrollIntoView())
  return true
}

export const canSetReference = (state: EditorState): boolean =>
  setReference(state)

const REFERENCE_UPDATE = 'referenceUpdate'

const updateReference =
  (pos: number, attrs: Record<string, unknown>, content?: Fragment): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(pos)
    if (!node || node.type.name !== 'reference') return false

    dispatch?.(
      state.tr
        .replaceWith(
          pos,
          pos + node.nodeSize,
          node.type.create(
            { ...node.attrs, ...attrs },
            content ?? node.content,
          ),
        )
        .setMeta(REFERENCE_UPDATE, true),
    )
    return true
  }

const referenceHtml = (state: EditorState, node: Node): string =>
  serialize(state.schema, node.content)

const referenceContentFrom = (state: EditorState, html: string): Fragment => {
  const body = new window.DOMParser().parseFromString(
    `<body>${html}</body>`,
    'text/html',
  ).body

  return (
    DOMParser.fromSchema(state.schema).parse(body).firstChild?.content ??
    Fragment.empty
  )
}

const isStructured = (structure: Csl | null | undefined): boolean =>
  !!(
    (structure?.author?.[0]?.given || structure?.author?.[0]?.family) &&
    structure.title &&
    structure.issued &&
    structure.formattedCitation
  )

const findReferenceById = (
  doc: Node,
  refId: string,
): FoundReference | undefined => {
  let found: FoundReference | undefined

  doc.descendants((node, pos) => {
    if (found) return false
    if (node.type.name === 'reference' && node.attrs.refId === refId)
      found = { node, pos }
    return !node.isTextblock
  })

  return found
}

const findReferenceNodeOptions = (
  state: EditorState,
): Record<string, unknown>[] => {
  const referenceOptions = []

  state.doc.nodesBetween(0, state.doc.content.size, node => {
    if (node.type.name === 'reference' && node.attrs.valid === true) {
      const { refId, structure, originalText } = node.attrs
      if (isStructured(structure)) {
        referenceOptions.push({
          ...structure,
          id: refId,
          originalText,
        })
      }
    }
  })

  return referenceOptions
}

const findReferenceNodes = (
  state: EditorState,
): { items: Record<string, unknown>[] } => {
  const references = {
    items: [],
  }

  state.doc.nodesBetween(0, state.doc.content.size, node => {
    if (node.type.name === 'reference' && node.attrs.valid === true) {
      const item = {
        id: node.attrs.refId,
        ...node.attrs.structure,
      }

      references.items.push(item)
    }
  })

  return references
}
// #endregion reference commands

// #region callout commands
const findCalloutNodes = (
  state: EditorState,
): { citationID: string; citationItems: unknown[] }[] => {
  const callouts = []

  state.doc.nodesBetween(0, state.doc.content.size, node => {
    if (
      node.type.name === 'callout' &&
      node.attrs.citationItems &&
      node.attrs.citationItems.length > 0
    ) {
      callouts.push({
        citationID: node.attrs.id,
        citationItems: node.attrs.citationItems,
      })
    }
  })

  return callouts
}

const keepNodeSelection = (
  state: EditorState,
  tr: Transaction,
): Transaction => {
  const { selection } = state
  if (!(selection instanceof NodeSelection)) return tr

  const pos = tr.mapping.map(selection.from, -1)
  const node = tr.doc.nodeAt(pos)
  if (node?.type !== selection.node.type) return tr

  return tr.setSelection(NodeSelection.create(tr.doc, pos))
}

const updateCallout =
  (pos: number, items: CalloutItem[], text?: string): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(pos)
    if (!node || node.type.name !== 'callout') return false
    if (!dispatch) return true

    const attrs = {
      ...node.attrs,
      citationItems: items,
      ...(text !== undefined ? { citationCalloutText: text } : {}),
    }

    const tr =
      text !== undefined
        ? state.tr.replaceWith(
            pos,
            pos + node.nodeSize,
            node.type.create(attrs, state.schema.text(text)),
          )
        : state.tr.setNodeMarkup(pos, node.type, attrs, node.marks)

    dispatch(keepNodeSelection(state, tr).scrollIntoView())
    return true
  }

const referenceListEnd = (doc: Node): number => {
  let end = doc.content.size

  doc.descendants((node, pos) => {
    if (node.type.name === 'refList') end = pos + node.nodeSize - 1
    return !node.isTextblock
  })

  return end
}

const citeNewReference =
  (
    calloutPos: number,
    structure: Record<string, unknown>,
    html: string,
  ): Command =>
  (state, dispatch) => {
    const callout = state.doc.nodeAt(calloutPos)
    const type = state.schema.nodes.reference
    if (!type || callout?.type.name !== 'callout') return false
    if (!dispatch) return true

    const refId = uuid()
    const items: CalloutItem[] = callout.attrs.citationItems ?? []

    const reference = type.create(
      {
        refId,
        valid: true,
        needsValidation: false,
        needsReview: false,
        structure,
        citationNumber: String(structure['citation-number'] ?? ''),
      },
      referenceContentFrom(state, html),
    )

    const tr = state.tr
      .setNodeMarkup(calloutPos, null, {
        ...callout.attrs,
        citationItems: [...items, { id: refId }],
      })
      .insert(referenceListEnd(state.doc), reference)

    dispatch(keepNodeSelection(state, tr))
    return true
  }

const inReference = ($pos: ResolvedPos): boolean =>
  $pos.parent.type.name === 'reference'

export const insertCallout: Command = (state, dispatch) => {
  const { selection } = state
  const { empty, from, $to, to } = selection
  const { tr } = state
  if (inReference(selection.$from) || inReference($to)) return false

  const query =
    selection instanceof TextSelection && !empty
      ? state.doc.textBetween(from, to, ' ').trim()
      : ''

  if ($to.parent.type === state.schema.nodes.callout)
    tr.setSelection(TextSelection.create(state.doc, $to.after()))
  else if (!empty) tr.setSelection(TextSelection.near($to, -1))

  const type = state.schema.nodes.callout
  const text: string = type.spec.attrs.citationCalloutText.default

  const id = uuid()

  const callout = type.create(
    { id, citationCalloutText: text },
    state.schema.text(text),
  )

  tr.replaceSelectionWith(callout)

  let calloutPos: number | undefined

  tr.doc.descendants((node, pos) => {
    if (calloutPos !== undefined) return false
    if (node.type === type && node.attrs.id === id) calloutPos = pos
    return true
  })

  if (calloutPos === undefined) return false

  dispatch?.(
    tr
      .setSelection(NodeSelection.create(tr.doc, calloutPos))
      .setMeta(queryKey, { id, query, focus: true }),
  )
  return true
}
// #endregion callout commands

// #region citable references
const citableIds = new WeakMap<Node, Set<string>>()

const citableReferenceIds = (doc: Node): Set<string> => {
  const cached = citableIds.get(doc)
  if (cached) return cached
  const ids = new Set<string>()

  doc.descendants(node => {
    if (node.type.name !== 'reference') return !node.isTextblock

    if (node.attrs.valid === true && node.attrs.structure?.issued)
      ids.add(node.attrs.refId)

    return false
  })

  citableIds.set(doc, ids)
  return ids
}

const citableCallouts = (
  state: EditorState,
): { citationID: string; citationItems: CalloutItem[] }[] => {
  const citable = citableReferenceIds(state.doc)

  return findCalloutNodes(state)
    .map(callout => ({
      ...callout,
      citationItems: (callout.citationItems as CalloutItem[]).filter(item =>
        citable.has(item.id),
      ),
    }))
    .filter(callout => callout.citationItems.length)
}

type MissingReferences = 'some' | 'all'

const missingReferences = (
  doc: Node,
  callout: Node,
): MissingReferences | null => {
  const items: CalloutItem[] = callout.attrs.citationItems ?? []
  const citable = citableReferenceIds(doc)
  const missing = items.filter(item => !citable.has(item.id)).length
  if (!missing) return null
  return missing === items.length ? 'all' : 'some'
}

const missingReferenceDecorations = (state: EditorState): DecorationSet => {
  const decorations: Decoration[] = []

  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'callout') return true
    const missing = missingReferences(state.doc, node)

    if (missing)
      decorations.push(
        Decoration.node(
          pos,
          pos + node.nodeSize,
          {
            class: 'missing-reference',
            title: i18next.t(
              missing === 'all'
                ? `${I18N_PREFIX}.allReferencesMissing`
                : `${I18N_PREFIX}.someReferencesMissing`,
            ),
          },
          { missingReference: missing },
        ),
      )

    return false
  })

  return DecorationSet.create(state.doc, decorations)
}
// #endregion citable references

// #region callout numbering
const isRemote = (tr: Transaction): boolean =>
  !!tr.getMeta('valueSync') ||
  !!(tr.getMeta('y-sync$') as { isChangeOrigin?: boolean } | undefined)
    ?.isChangeOrigin

const numberingKey = new PluginKey<boolean>('calloutNumbering')

const numberingInputs = new WeakMap<Node, string>()

const calloutNumberingInputs = (doc: Node): string => {
  const cached = numberingInputs.get(doc)
  if (cached !== undefined) return cached
  const parts: string[] = []

  doc.descendants(node => {
    if (node.type.name === 'reference' && node.attrs.valid)
      parts.push(
        `r:${node.attrs.refId}:${JSON.stringify(node.attrs.structure)}`,
      )

    if (node.type.name === 'callout') {
      const items: CalloutItem[] = node.attrs.citationItems ?? []
      const ids = items.map(item => item.id).sort()
      parts.push(`c:${node.attrs.id}:${ids.join(',')}`)
    }

    return true
  })

  const inputs = parts.join('|')
  numberingInputs.set(doc, inputs)
  return inputs
}

const numberingView =
  (formatCallouts?: FormatCallouts) =>
  (view: EditorView): PluginView => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let scheduledFor: string | undefined

    const renumber = async (): Promise<void> => {
      const inputs = calloutNumberingInputs(view.state.doc)
      const callouts = citableCallouts(view.state)

      const result =
        formatCallouts && callouts.length
          ? await formatCallouts(
              findReferenceNodes(view.state),
              callouts,
            ).catch(() => null)
          : null

      if (view.isDestroyed) return
      if (calloutNumberingInputs(view.state.doc) !== inputs) return

      scheduledFor = undefined
      setCalloutTexts(
        result?.calloutTexts ?? [],
        result?.orderedReferenceIds ?? [],
      )(view.state, view.dispatch)
    }

    return {
      update: (): void => {
        const stale = numberingKey.getState(view.state)
        if (!view.editable || !stale) return
        const inputs = calloutNumberingInputs(view.state.doc)
        if (inputs === scheduledFor) return

        scheduledFor = inputs
        clearTimeout(timer)
        timer = setTimeout(() => {
          renumber().catch(() => undefined)
        })
      },
      destroy: (): void => clearTimeout(timer),
    }
  }

const numberingPlugin = (formatCallouts?: FormatCallouts): Plugin<boolean> =>
  new Plugin<boolean>({
    key: numberingKey,
    state: {
      init: (): boolean => false,
      apply: (tr, stale, oldState, newState): boolean => {
        const forced = tr.getMeta(numberingKey) as boolean | undefined
        if (forced !== undefined) return forced
        if (stale || !tr.docChanged || isRemote(tr)) return stale

        return (
          calloutNumberingInputs(oldState.doc) !==
          calloutNumberingInputs(newState.doc)
        )
      },
    },
    view: numberingView(formatCallouts),
    props: {
      decorations: (state): DecorationSet | null =>
        formatCallouts && numberingKey.getState(state)
          ? pendingCallouts(state)
          : null,
    },
  })

const pendingCallouts = (state: EditorState): DecorationSet => {
  const decorations: Decoration[] = []

  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'callout') return true
    const items: CalloutItem[] = node.attrs.citationItems ?? []
    const placeholder = node.type.spec.attrs?.citationCalloutText.default

    if (items.length && node.attrs.citationCalloutText === placeholder)
      decorations.push(
        Decoration.node(pos, pos + node.nodeSize, {}, { pendingLabel: true }),
      )

    return false
  })

  return DecorationSet.create(state.doc, decorations)
}

export const renumberCallouts: Command = (state, dispatch) => {
  dispatch?.(state.tr.setMeta(numberingKey, true))
  return true
}

const setCalloutTexts =
  (texts: CalloutText[], orderedReferenceIds: string[]): Command =>
  (state, dispatch) => {
    if (!dispatch) return true
    const { tr } = state
    const rank = (item: CalloutItem): number =>
      orderedReferenceIds.indexOf(item.id)

    state.doc.descendants((node, pos) => {
      if (node.type.name !== 'callout') return true
      const items: CalloutItem[] = node.attrs.citationItems ?? []

      const label = items.length
        ? texts.find(each => each.id === node.attrs.id)
        : undefined

      const text: string | undefined = items.length
        ? (label?.text ?? node.attrs.citationCalloutText)
        : node.type.spec.attrs?.citationCalloutText.default

      if (!text) return false

      const contentChanged = text !== node.textContent

      const ordered = [...items].sort((a, b) => rank(a) - rank(b))
      const reordered = ordered.some((item, i) => item.id !== items[i].id)
      const from = tr.mapping.map(pos)

      if (text !== node.attrs.citationCalloutText || reordered)
        tr.setNodeMarkup(
          from,
          null,
          { ...node.attrs, citationItems: ordered, citationCalloutText: text },
          node.marks,
        )

      if (contentChanged)
        tr.replaceWith(
          from + 1,
          from + 1 + node.content.size,
          state.schema.text(text),
        )

      return false
    })

    dispatch(
      keepNodeSelection(state, tr)
        .setMeta(numberingKey, false)
        .setMeta('addToHistory', false),
    )
    return true
  }
// #endregion callout numbering

// #region callout query
type CalloutQuery = { id: string; query: string; focus: boolean } | null

const queryKey = new PluginKey<CalloutQuery>('calloutQuery')

const calloutAt = (state: EditorState): FoundReference | undefined => {
  const { selection } = state
  if (!(selection instanceof NodeSelection)) return undefined
  if (selection.node.type.name !== 'callout') return undefined
  return { node: selection.node, pos: selection.from }
}

const selectedCalloutId = (state: EditorState): string | undefined =>
  calloutAt(state)?.node.attrs.id

const queryPlugin = (): Plugin<CalloutQuery> =>
  new Plugin<CalloutQuery>({
    key: queryKey,
    state: {
      init: (): CalloutQuery => null,
      apply: (tr, current, _, newState): CalloutQuery => {
        const next = tr.getMeta(queryKey) as CalloutQuery | undefined
        if (next !== undefined) return next
        const id = selectedCalloutId(newState)
        if (current && id === current.id) return current
        if (id && tr.getMeta('pointer')) return { id, query: '', focus: true }
        return null
      },
    },
  })

const calloutQuery = (state: EditorState, id: string): string => {
  const current = queryKey.getState(state)
  return current?.id === id ? current.query : ''
}

const focusesFilter = (state: EditorState, id: string): boolean => {
  const current = queryKey.getState(state)
  return current?.id === id && current.focus
}
// #endregion callout query

// #region atomic callouts
const NUMERIC_LABEL = /^\d+(\s*[,–-]\s*\d+)*$/

const calloutView: NodeViewConstructor = (
  node,
  _view,
  _getPos,
  decorations,
) => {
  const dom = document.createElement('span')
  dom.className = 'callout'
  dom.contentEditable = 'false'
  const label: string = node.attrs.citationCalloutText
  const items: CalloutItem[] = node.attrs.citationItems ?? []

  if (decorations.some(each => each.spec.missingReference === 'all'))
    dom.textContent = i18next.t(`${I18N_PREFIX}.missingReference`)
  else if (!items.length || decorations.some(each => each.spec.pendingLabel))
    dom.textContent = i18next.t(`${I18N_PREFIX}.emptyCitation`)
  else dom.textContent = label || node.textContent

  if (NUMERIC_LABEL.test(dom.textContent)) dom.classList.add('numeric')

  return { dom, ignoreMutation: (): boolean => true }
}

const wraps = (view: EditorView, pos: number): boolean => {
  const dom = view.nodeDOM(pos)
  return dom instanceof Element && dom.getClientRects().length > 1
}

const skippedCallout = (view: EditorView, from: number): number | undefined => {
  const { selection } = view.state
  if (!(selection instanceof TextSelection) || !selection.empty)
    return undefined
  const callout = selection.$head.nodeBefore
  if (callout?.type.name !== 'callout') return undefined
  const pos = selection.head - callout.nodeSize
  return from <= pos && wraps(view, pos) ? pos : undefined
}

const sameLine = (a: DOMRect, b: DOMRect): boolean =>
  Math.abs(a.top + a.bottom - b.top - b.bottom) / 2 < b.height / 2

const calloutEndingOnCaretLine = (view: EditorView): number | undefined => {
  const { selection } = view.state
  if (!(selection instanceof TextSelection) || !selection.empty)
    return undefined
  const caret = document.getSelection()?.getRangeAt(0).getClientRects()[0]
  if (!caret) return undefined

  const { $head, head } = selection
  const start = $head.start()
  let found: number | undefined

  $head.parent.forEach((child, offset) => {
    const pos = start + offset
    if (child.type.name !== 'callout' || pos + child.nodeSize > head) return
    const dom = view.nodeDOM(pos)
    if (!(dom instanceof Element)) return
    const rects = dom.getClientRects()
    if (rects.length > 1 && sameLine(rects[rects.length - 1], caret))
      found = pos
  })

  return found
}

const removeCalloutsFromReferences = (
  state: EditorState,
): Transaction | null => {
  const ranges: { from: number; to: number }[] = []

  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'reference') return !node.isTextblock

    node.descendants((child, offset) => {
      if (child.type.name === 'callout')
        ranges.push({
          from: pos + 1 + offset,
          to: pos + 1 + offset + child.nodeSize,
        })

      return false
    })

    return false
  })

  if (!ranges.length) return null
  const { tr } = state
  ranges.reverse().forEach(({ from, to }) => tr.delete(from, to))
  return tr
}

const atomicCallouts = (): Plugin => {
  let endFrom: number | null = null

  return new Plugin({
    appendTransaction: (trs, _oldState, state): Transaction | null =>
      trs.some(tr => tr.docChanged)
        ? removeCalloutsFromReferences(state)
        : null,
    props: {
      nodeViews: { callout: calloutView },
      decorations: missingReferenceDecorations,
      handleKeyDown: (view, event): boolean => {
        const plain =
          !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey

        endFrom =
          plain && event.key === 'End' ? view.state.selection.head : null

        if (!plain || event.key !== 'Home') return false
        const pos = calloutEndingOnCaretLine(view)
        if (pos === undefined) return false

        view.dispatch(
          view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)),
        )

        return true
      },
      handleDOMEvents: {
        mousedown: (): boolean => {
          endFrom = null
          return false
        },
      },
    },
    view: () => ({
      update: (view, previous): void => {
        if (endFrom === null || view.state.selection.eq(previous.selection))
          return
        const pos = skippedCallout(view, endFrom)
        endFrom = null
        if (pos === undefined) return
        const { doc } = view.state

        setTimeout(() => {
          if (view.isDestroyed || !view.state.doc.eq(doc)) return
          view.dispatch(
            view.state.tr.setSelection(NodeSelection.create(doc, pos)),
          )
        })
      },
    }),
  })
}
// #endregion atomic callouts

// #region reference status
const citedIds = new WeakMap<Node, Set<string> | null>()

const citedReferenceIds = (doc: Node): Set<string> | null => {
  if (citedIds.has(doc)) return citedIds.get(doc) ?? null
  let hasCallouts = false
  const ids = new Set<string>()

  doc.descendants(node => {
    if (node.type.name === 'reference') return false
    if (node.type.name !== 'callout') return true
    hasCallouts = true
    const items: CalloutItem[] = node.attrs.citationItems ?? []
    items.forEach(item => ids.add(item.id))
    return false
  })

  const result = hasCallouts ? ids : null
  citedIds.set(doc, result)
  return result
}

const referenceStatus = (
  node: Node,
  pending: readonly string[],
  cited: Set<string> | null = null,
): string => {
  if (pending.includes(node.attrs.refId)) return 'checking'
  if (node.attrs.needsValidation) return 'unchecked'
  if (node.attrs.needsReview) return 'review'
  if (!isStructured(node.attrs.structure)) return 'unstructured'
  if (cited && !cited.has(node.attrs.refId)) return 'uncited'
  return 'valid'
}

const statusSlot = (): HTMLElement => {
  const slot = document.createElement('span')
  slot.className = 'reference-marks'
  slot.contentEditable = 'false'
  return slot
}

const statusDecorations = (state: EditorState): DecorationSet => {
  const pending = pendingLookups(state)
  const decorations: Decoration[] = []

  const cited = citedReferenceIds(state.doc)

  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'reference') return !node.isTextblock
    const status = referenceStatus(node, pending, cited)
    const { from, to } = state.selection
    const current = from > pos && to < pos + node.nodeSize

    decorations.push(
      Decoration.node(pos, pos + node.nodeSize, {
        'data-reference-status': status,
        ...(current ? { class: 'current' } : {}),
      }),
      Decoration.widget(pos + 1, statusSlot, {
        ignoreSelection: true,
        key: 'reference-marks',
        side: -1,
      }),
    )

    return false
  })

  return DecorationSet.create(state.doc, decorations)
}
// #endregion reference status

// #region reference lookup
const DOI = /(10.(\d)+\/([^(\s>"<)])+)/i

const DOI_ONLY = /^(doi:\s*|https?:\/\/(dx\.)?doi\.org\/)?10\.\d+\/[^\s"<>]+$/i

const originalOf = (state: EditorState, node: Node): string =>
  node.attrs.originalText || `<p class="ref">${referenceHtml(state, node)}</p>`

const structuresOf = (node: Node, original: string): Structures => {
  const { possibleStructures } = node.attrs

  return {
    original: possibleStructures?.original || original,
    anyStyle: possibleStructures?.anyStyle || '',
    crossRef: possibleStructures?.crossRef || [],
    datacite: possibleStructures?.datacite || [],
    custom: possibleStructures?.custom || '',
  }
}

const lookUp = async (
  state: EditorState,
  node: Node,
  { parseReference, findReference, getDataFromDatacite }: LookupOptions,
): Promise<LookupResult | null> => {
  if (!findReference) return null
  const original = originalOf(state, node)
  const structures = structuresOf(node, original)
  const citationNumber: string = node.attrs.citationNumber
  const doi = getDataFromDatacite ? original.match(DOI)?.[0] : undefined

  if (doi) {
    const response = await findReference(doi, true, false)
    const match = response.matches?.[0]

    if (match) {
      const csl = { ...match, 'citation-number': citationNumber || '' }

      return {
        attrs: {
          structure: csl,
          possibleStructures: response.fromCrossref
            ? { ...structures, crossRef: [csl], datacite: [] }
            : { ...structures, datacite: csl },
          originalText: original,
          needsValidation: false,
          needsReview: false,
          valid: true,
        },
        ...(DOI_ONLY.test(striptags(original).trim())
          ? { content: csl.formattedCitation }
          : {}),
      }
    }
  }

  const content = striptags(original)

  const [parsedResponse, found] = await Promise.all([
    parseReference ? parseReference({ content }) : Promise.resolve(content),
    findReference(original, false),
  ])

  const parsed: Csl =
    parsedResponse === content ? {} : (JSON.parse(parsedResponse)[0] ?? {})

  const number = citationNumber || parsed['citation-number'] || ''

  return {
    attrs: {
      possibleStructures: {
        ...structures,
        anyStyle: { ...parsed, 'citation-number': number },
        crossRef: (found || []).map(csl => ({
          ...csl,
          'citation-number': number,
        })),
      },
      originalText: original,
      citationNumber: number,
      needsValidation: false,
      needsReview: true,
      valid: node.attrs.valid === true,
    },
  }
}

type LookupState = { pending: readonly string[] }

type LookupMeta = { request?: string; done?: string }

const lookupKey = new PluginKey<LookupState>('referenceLookup')

const pendingLookups = (state: EditorState): readonly string[] =>
  lookupKey.getState(state)?.pending ?? []

const requestLookup = (view: EditorView, refId: string): void =>
  view.dispatch(
    view.state.tr
      .setMeta(lookupKey, { request: refId })
      .setMeta('addToHistory', false),
  )

const needsLookup = (node: Node): boolean => !!node.attrs.needsValidation

const touchedReferences = (
  tr: Transaction,
  doc: Node,
  include: (node: Node) => boolean = needsLookup,
): string[] => {
  const ids = new Set<string>()

  tr.mapping.maps.forEach((map, index) => {
    const rest = tr.mapping.slice(index + 1)

    map.forEach((_oldFrom, _oldTo, newFrom, newTo) => {
      const from = rest.map(newFrom, -1)
      const to = Math.min(rest.map(newTo, 1), doc.content.size)

      doc.nodesBetween(from, to, node => {
        if (node.type.name !== 'reference') return !node.isTextblock
        if (include(node) && node.attrs.refId) ids.add(node.attrs.refId)
        return false
      })
    })
  })

  return [...ids]
}

const referenceFocus = overlayFocus('referenceOverlay', 'reference-overlay')

const referenceAt = (state: EditorState): FoundReference | undefined => {
  const { selection } = state
  if (selection instanceof NodeSelection) return undefined
  const { $from } = selection

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.name === 'reference')
      return { node, pos: $from.before(depth) }
  }

  return undefined
}

const checkedReference = (node: Node): boolean => !node.attrs.needsValidation

const editedValidReference = (node: Node): boolean =>
  node.attrs.valid === true &&
  !node.attrs.needsReview &&
  !node.attrs.needsValidation

const staleReviews = (
  trs: readonly Transaction[],
  oldState: EditorState,
  newState: EditorState,
  canLookUp: boolean,
): Transaction | null => {
  const include = canLookUp ? checkedReference : editedValidReference

  const ids = new Set(
    trs
      .filter(
        tr =>
          tr.docChanged &&
          !isRemote(tr) &&
          !isHistoryTransaction(tr) &&
          !tr.getMeta(lookupKey) &&
          !tr.getMeta(REFERENCE_UPDATE),
      )
      .flatMap(tr => touchedReferences(tr, tr.doc, include)),
  )

  const { tr } = newState

  ids.forEach(refId => {
    const now = findReferenceById(newState.doc, refId)
    const before = findReferenceById(oldState.doc, refId)
    if (!now || !before || !include(now.node)) return
    if (now.node.textContent === before.node.textContent) return

    if (!canLookUp) {
      tr.setNodeMarkup(now.pos, null, { ...now.node.attrs, needsReview: true })
      return
    }

    tr.setNodeMarkup(now.pos, null, {
      ...now.node.attrs,
      needsValidation: true,
      needsReview: false,
      originalText: '',
      possibleStructures: {},
    })
  })

  return tr.docChanged ? tr : null
}

const focusedReference = (state: EditorState): FoundReference | undefined =>
  referenceFocus.isReady(state) ? referenceAt(state) : undefined

const enteredUncheckedReference = (
  oldState: EditorState,
  newState: EditorState,
): string | null => {
  const found = focusedReference(newState)
  if (!found?.node.attrs.needsValidation) return null
  const refId: string = found.node.attrs.refId
  if (focusedReference(oldState)?.node.attrs.refId === refId) return null
  if (pendingLookups(newState).includes(refId)) return null
  return refId
}

const LOOKUP_DELAY = 800

const MAX_LOOKUPS = 2

const lookupView =
  (options: LookupOptions) =>
  (view: EditorView): PluginView => {
    const handled = new Set<string>()
    let running = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const run = async (refId: string): Promise<void> => {
      const found = findReferenceById(view.state.doc, refId)
      const text = found?.node.textContent

      const result =
        found?.node.attrs.needsValidation && view.editable
          ? await lookUp(view.state, found.node, options).catch(() => null)
          : null

      if (view.isDestroyed) return
      const current = findReferenceById(view.state.doc, refId)
      const stillNeeded = !!current?.node.attrs.needsValidation
      if (stillNeeded && current.node.textContent !== text) return

      const tr = view.state.tr
        .setMeta(lookupKey, { done: refId })
        .setMeta('addToHistory', false)

      if (result && current && stillNeeded) {
        const { node, pos } = current
        tr.setNodeMarkup(pos, null, { ...node.attrs, ...result.attrs })

        if (result.content !== undefined)
          tr.replaceWith(
            pos + 1,
            pos + 1 + node.content.size,
            referenceContentFrom(view.state, result.content),
          )
      }

      view.dispatch(tr)
    }

    const settle = async (refId: string): Promise<void> => {
      try {
        await run(refId)
      } finally {
        running -= 1
        handled.delete(refId)
        clearTimeout(timer)
        timer = setTimeout(pump, LOOKUP_DELAY)
      }
    }

    function pump(): void {
      if (view.isDestroyed) return

      pendingLookups(view.state).forEach(refId => {
        if (running >= MAX_LOOKUPS || handled.has(refId)) return
        handled.add(refId)
        running += 1

        settle(refId).catch(() => undefined)
      })
    }

    if (pendingLookups(view.state).length)
      timer = setTimeout(pump, LOOKUP_DELAY)

    return {
      update: (_, previous): void => {
        const pending = pendingLookups(view.state)
        if (pending === pendingLookups(previous)) return
        if (pending.every(refId => handled.has(refId))) return
        clearTimeout(timer)
        timer = setTimeout(pump, LOOKUP_DELAY)
      },
      destroy: (): void => clearTimeout(timer),
    }
  }

const lookupPlugin = (options: LookupOptions | null): Plugin<LookupState> =>
  new Plugin<LookupState>({
    key: lookupKey,
    state: {
      init: (): LookupState => ({ pending: [] }),
      apply: (tr, value, _, newState): LookupState => {
        if (!options) return value
        const meta = tr.getMeta(lookupKey) as LookupMeta | undefined
        const local = tr.docChanged && !isRemote(tr)

        const added = [
          ...new Set([
            ...(meta?.request ? [meta.request] : []),
            ...(local ? touchedReferences(tr, newState.doc) : []),
          ]),
        ].filter(refId => !value.pending.includes(refId))

        const kept = meta?.done
          ? value.pending.filter(refId => refId !== meta.done)
          : value.pending

        if (!added.length && kept === value.pending) return value
        return { pending: [...kept, ...added] }
      },
    },
    view: options ? lookupView(options) : undefined,
    props: { decorations: statusDecorations },
    appendTransaction: (trs, oldState, newState): Transaction | null => {
      const tr = staleReviews(trs, oldState, newState, !!options)
      const refId = options
        ? enteredUncheckedReference(oldState, newState)
        : null
      if (!refId) return tr
      if (tr) return tr.setMeta(lookupKey, { request: refId })

      return newState.tr
        .setMeta(lookupKey, { request: refId })
        .setMeta('addToHistory', false)
    },
  })
// #endregion reference lookup

// #region ui shared
const textOf = (html: string): string => {
  const element = document.createElement('div')
  element.innerHTML = html
  return element.textContent ?? ''
}

const StyleBadge = styled.span`
  align-self: flex-start;
  border: 1px solid ${th('colorPrimary')};
  border-radius: ${th('borderRadius')};
  display: inline-flex;
  font-size: ${th('fontSizeBaseSmall')};
  overflow: hidden;

  > span {
    padding: ${grid(0.5)} ${grid(1.5)};
  }

  > span:first-child {
    background: ${th('colorPrimary')};
    color: ${th('colorTextReverse')};
  }

  > span:last-child {
    background: ${th('colorPrimaryVeryLight')};
    color: ${th('colorPrimary')};
  }
`

const CitationStyleBadge = ({
  styleName,
}: {
  styleName?: string
}): ReactNode => {
  const { t } = useTranslation()

  return (
    <StyleBadge>
      <span>{t(`${I18N_PREFIX}.citationStyle`)}</span>
      <span>{t(`configPage.production.${styleName || 'apa'}`)}</span>
    </StyleBadge>
  )
}
// #endregion ui shared

// #region ui citation form
const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${grid(1.5)};
`

const AuthorRow = styled.div`
  align-items: end;
  display: grid;
  gap: ${grid(1)};
  grid-template-columns: 1fr 1fr auto;
`

const Label = styled.label`
  display: flex;
  flex-direction: column;
  font-size: ${th('fontSizeBaseSmall')};
  gap: ${grid(0.5)};
`

const Section = styled.div`
  display: flex;
  flex-direction: column;
  font-size: ${th('fontSizeBaseSmall')};
  gap: ${grid(0.5)};
`

const Authors = styled(Section)`
  gap: ${grid(1)};

  > ${AuthorRow}, > :last-child {
    margin-top: ${grid(2)};
  }
`

const Preview = styled.div`
  background: ${th('colorBackgroundHue')};
  border-radius: ${th('borderRadius')};
  font-size: ${th('fontSizeBase')};
  padding: ${grid(1)};
`

type Field = { key: keyof Csl & string; label: string }

const fields: Field[] = [
  { key: 'title', label: 'articleTitle' },
  { key: 'container-title', label: 'journal' },
  { key: 'doi', label: 'doi' },
  { key: 'volume', label: 'volume' },
  { key: 'issue', label: 'issue' },
  { key: 'page', label: 'pages' },
  { key: 'citation-number', label: 'citationNumber' },
]

const yearOf = (csl: Csl): string =>
  typeof csl.issued === 'object' ? (csl.issued?.raw ?? '') : (csl.issued ?? '')

const namedAuthors = (csl: Csl): NonNullable<Csl['author']> =>
  (csl.author ?? []).filter(
    author => author.family?.trim() || author.given?.trim(),
  )

const FieldError = styled.span`
  color: ${th('colorError')};
  font-size: ${th('fontSizeBaseSmall')};
`

type CitationFormProps = {
  cancelLabel?: string
  initial: Csl
  format?: FormatReference
  styleName?: string
  onCancel: () => void
  onSave: (csl: Csl) => void
}

const CitationForm = ({
  cancelLabel,
  initial,
  format,
  styleName,
  onCancel,
  onSave,
}: CitationFormProps): ReactNode => {
  const { t } = useTranslation()

  const [csl, setCsl] = useState<Csl>(() => ({
    author: [],
    title: '',
    'container-title': initial.journalTitle ?? '',
    issued: { raw: '' },
    ...initial,
  }))
  const [formatted, setFormatted] = useState(initial.formattedCitation ?? '')

  useEffect(() => {
    if (!format) return undefined
    let cancelled = false

    const run = debounce(async () => {
      const result = await format(csl)
      if (!cancelled) setFormatted(result.formattedCitation)
    }, 250)

    run()

    return (): void => {
      cancelled = true
      run.cancel()
    }
  }, [csl, format])

  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formatFailed, setFormatFailed] = useState(false)
  const missingAuthor = submitted && !namedAuthors(csl).length
  const missingTitle = submitted && !csl.title?.trim()

  const save = async (): Promise<void> => {
    setSubmitted(true)
    setFormatFailed(false)
    if (!namedAuthors(csl).length || !csl.title?.trim()) return

    const cleaned: Csl = {
      ...csl,
      author: namedAuthors(csl),
      ...('journalTitle' in csl
        ? { journalTitle: csl['container-title'] }
        : {}),
    }

    setSaving(true)

    const formattedCitation = format
      ? await format(cleaned)
          .then(result => result.formattedCitation)
          .catch(() => '')
      : formatted

    setSaving(false)

    if (!formattedCitation) {
      setFormatFailed(true)
      return
    }

    onSave({ ...cleaned, formattedCitation })
  }

  const set = (key: string, value: unknown): void =>
    setCsl(prev => ({ ...prev, [key]: value }))

  const setAuthor = (
    index: number,
    key: 'given' | 'family',
    value: string,
  ): void =>
    set(
      'author',
      (csl.author ?? []).map((a, i) =>
        i === index ? { ...a, [key]: value } : a,
      ),
    )

  return (
    <Form
      onSubmit={(event): void => {
        event.preventDefault()
        save().catch(() => setSaving(false))
      }}
    >
      <CitationStyleBadge styleName={styleName} />
      <Section>
        {t(`${I18N_PREFIX}.preview`)}
        <Preview dangerouslySetInnerHTML={{ __html: sanitize(formatted) }} />
      </Section>
      <Authors>
        {t(`${I18N_PREFIX}.authors`)}
        {(csl.author ?? []).map((author, index) => (
          <AuthorRow key={index}>
            <Label>
              {t(`${I18N_PREFIX}.familyName`)}
              <Input
                onChange={(event): void =>
                  setAuthor(index, 'family', event.target.value)
                }
                status={missingAuthor ? 'error' : undefined}
                value={author.family ?? ''}
              />
            </Label>
            <Label>
              {t(`${I18N_PREFIX}.givenName`)}
              <Input
                onChange={(event): void =>
                  setAuthor(index, 'given', event.target.value)
                }
                status={missingAuthor ? 'error' : undefined}
                value={author.given ?? ''}
              />
            </Label>
            <Button
              aria-label={t(`${I18N_PREFIX}.removeAuthor`)}
              danger
              icon={<Delete />}
              onClick={(): void =>
                set(
                  'author',
                  (csl.author ?? []).filter((_, i) => i !== index),
                )
              }
              title={t(`${I18N_PREFIX}.removeAuthor`)}
              type="primary"
            />
          </AuthorRow>
        ))}
        <ButtonGroup justify="left">
          <Button
            icon={<Plus />}
            onClick={(): void =>
              set('author', [...(csl.author ?? []), { given: '', family: '' }])
            }
            size="medium"
          >
            {t(`${I18N_PREFIX}.addAuthor`)}
          </Button>
        </ButtonGroup>
        {missingAuthor && (
          <FieldError role="alert">
            {t(`${I18N_PREFIX}.authorRequired`)}
          </FieldError>
        )}
      </Authors>
      {fields.map(field => {
        const missing = field.key === 'title' && missingTitle

        return (
          <Label key={field.key}>
            {t(`${I18N_PREFIX}.${field.label}`)}
            <Input
              onChange={(event): void => set(field.key, event.target.value)}
              status={missing ? 'error' : undefined}
              value={(csl[field.key] as string | undefined) ?? ''}
            />
            {missing && (
              <FieldError role="alert">
                {t(`${I18N_PREFIX}.titleRequired`)}
              </FieldError>
            )}
          </Label>
        )
      })}
      <Label>
        {t(`${I18N_PREFIX}.year`)}
        <Input
          onChange={(event): void => set('issued', { raw: event.target.value })}
          value={yearOf(csl)}
        />
      </Label>
      {formatFailed && (
        <FieldError role="alert">{t(`${I18N_PREFIX}.formatFailed`)}</FieldError>
      )}
      <Modal.footer>
        <ButtonGroup justify="right">
          <Button onClick={onCancel}>
            {cancelLabel ?? t(`${I18N_PREFIX}.cancel`)}
          </Button>
          <Button htmlType="submit" loading={saving} type="primary">
            {t(`${I18N_PREFIX}.save`)}
          </Button>
        </ButtonGroup>
      </Modal.footer>
    </Form>
  )
}
// #endregion ui citation form

// #region ui reference status badges
const statusVariants: Record<string, BadgeVariant | undefined> = {
  checking: undefined,
  unchecked: 'disabled',
  review: 'warning',
  unstructured: 'warning',
  uncited: undefined,
  valid: 'success',
}

const StatusBadge = styled(Badge)`
  float: right;
  gap: ${grid(1)};
  margin-left: ${grid(1)};
  padding-block: ${grid(0.75)};
  text-indent: 0;
`

const ReferenceIcon = styled.span`
  color: ${th('colorTextMuted')};
  display: inline-block;
  margin-right: ${grid(1)};
  text-indent: 0;
  width: 1em;
`

const statusIcons: Record<string, ReactNode> = {
  checking: <Spinner reverse size={2.5} />,
  review: <Warning />,
  unstructured: <Warning />,
  valid: <Check />,
}

const ReferenceStatuses = (): ReactNode => {
  const { view, state } = useWax()
  const { t } = useTranslation()
  if (!view) return null

  const pending = pendingLookups(state)
  const references: Node[] = []

  state.doc.descendants(node => {
    if (node.type.name === 'reference') references.push(node)
    return !node.isTextblock
  })

  const slots = view.dom.querySelectorAll<HTMLElement>('.reference-marks')
  const cited = citedReferenceIds(state.doc)

  return references.map((node, index) => {
    const slot = slots[index]
    if (!slot) return null
    const status = referenceStatus(node, pending, cited)

    return createPortal(
      <>
        <StatusBadge small variant={statusVariants[status]}>
          {statusIcons[status]}
          {t(`${I18N_PREFIX}.statuses.${status}`)}
        </StatusBadge>
        <ReferenceIcon
          aria-label={t(`${I18N_PREFIX}.reference`)}
          role="img"
          title={t(`${I18N_PREFIX}.reference`)}
        >
          <Reference aria-hidden />
        </ReferenceIcon>
      </>,
      slot,
      `${index}-${node.attrs.refId}`,
    )
  })
}
// #endregion ui reference status badges

// #region ui citation picker
type ReferenceOption = { id: string; formattedCitation?: string }

const searchable = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

const matchesText = (text: string, filter: string): boolean => {
  const target = searchable(text)

  return searchable(filter)
    .split(' ')
    .every(term => target.includes(term))
}

const matches = (option: ReferenceOption, filter: string): boolean =>
  matchesText(textOf(option.formattedCitation ?? ''), filter)

type UncitableReference = { id: string; status: string; text: string }

const uncitableReferences = (state: EditorState): UncitableReference[] => {
  const pending = pendingLookups(state)
  const references: UncitableReference[] = []

  state.doc.descendants(node => {
    if (node.type.name !== 'reference') return !node.isTextblock
    const status = referenceStatus(node, pending)

    if (status !== 'valid')
      references.push({ id: node.attrs.refId, status, text: node.textContent })

    return false
  })

  return references
}

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};
  padding: ${grid(1)};
  width: ${grid(100)};
`

const Options = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};
  max-height: ${grid(80)};
  overflow-y: auto;

  p {
    display: inline;
    margin: 0;
  }
`

const Hint = styled.p`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
  margin: 0;
`

const UncitableHint = styled.span`
  color: ${th('colorTextMuted')};
  display: block;
  font-size: ${th('fontSizeBaseSmall')};
`

const Unavailable = styled.span`
  color: ${th('colorError')};
`

type CalloutPickerProps = {
  node: Node
  onNewReference: () => void
  pos: number
  view: EditorView
}

const CalloutPicker = ({
  node,
  onNewReference,
  pos,
  view,
}: CalloutPickerProps): ReactNode => {
  const { t } = useTranslation()
  const items: CalloutItem[] = node.attrs.citationItems ?? []
  const options = findReferenceNodeOptions(view.state) as ReferenceOption[]

  const unavailable = items.filter(
    item => !options.some(option => option.id === item.id),
  )

  const uncitable = uncitableReferences(view.state).filter(
    reference =>
      !options.some(option => option.id === reference.id) &&
      !items.some(item => item.id === reference.id),
  )

  const focused = useRef(!focusesFilter(view.state, node.attrs.id))

  const filterRef = useCallback((input: InputRef | null): void => {
    if (!input || focused.current) return
    focused.current = true
    setTimeout(() => input.focus({ preventScroll: true }))
  }, [])

  const [filter, setFilter] = useState(() => {
    const query = calloutQuery(view.state, node.attrs.id)
    return options.some(option => matches(option, query)) ? query : ''
  })

  const shown = options.filter(option => matches(option, filter))

  const toggle = (id: string): void => {
    const next = items.some(item => item.id === id)
      ? items.filter(item => item.id !== id)
      : [...items, { id }]

    updateCallout(pos, next)(view.state, view.dispatch)
  }

  return (
    <Panel>
      <Input
        allowClear
        aria-label={t(`${I18N_PREFIX}.filterReferences`)}
        onChange={(event): void => setFilter(event.target.value)}
        placeholder={t(`${I18N_PREFIX}.filterReferences`)}
        ref={filterRef}
        value={filter}
      />
      <Options>
        {unavailable.map(item => {
          const found = findReferenceById(view.state.doc, item.id)

          return (
            <Checkbox
              checked
              key={item.id}
              onChange={(): void => toggle(item.id)}
            >
              <Unavailable>
                {found
                  ? t(`${I18N_PREFIX}.incompleteReference`, {
                      text: found.node.textContent,
                      interpolation: { escapeValue: false },
                    })
                  : t(`${I18N_PREFIX}.missingReferenceOption`)}
              </Unavailable>
            </Checkbox>
          )
        })}
        {shown.map(option => (
          <Checkbox
            checked={items.some(item => item.id === option.id)}
            key={option.id}
            onChange={(): void => toggle(option.id)}
          >
            <span
              dangerouslySetInnerHTML={{
                __html: sanitize(option.formattedCitation ?? ''),
              }}
            />
          </Checkbox>
        ))}
        {uncitable
          .filter(reference => matchesText(reference.text, filter))
          .map(reference => (
            <Checkbox disabled key={reference.id}>
              {reference.text}
              <UncitableHint>
                {t(`${I18N_PREFIX}.hints.${reference.status}`)}
              </UncitableHint>
            </Checkbox>
          ))}
      </Options>
      {options.length === 0 && (
        <Hint>{t(`${I18N_PREFIX}.noCitableReferences`)}</Hint>
      )}
      <Button onClick={onNewReference}>
        {t(`${I18N_PREFIX}.newReference`)}
      </Button>
    </Panel>
  )
}
// #endregion ui citation picker

// #region ui callout overlay
type CalloutOverlayProps = {
  formatReference?: FormatReference
  node: Node
  pos: number
  styleName?: string
  view: EditorView
}

const CalloutOverlay = ({
  formatReference,
  node,
  pos,
  styleName,
  view,
}: CalloutOverlayProps): ReactNode => {
  const { t } = useTranslation()
  const [creating, setCreating] = useState(false)

  const create = (csl: Csl): void => {
    setCreating(false)
    citeNewReference(
      pos,
      csl,
      csl.formattedCitation ?? '',
    )(view.state, view.dispatch)
  }

  return (
    <>
      {!creating && (
        <Overlay
          from={pos + node.nodeSize}
          label={t(`${I18N_PREFIX}.citation`)}
          placement={['bottomLeft', 'topLeft']}
        >
          <CalloutPicker
            node={node}
            onNewReference={(): void => setCreating(true)}
            pos={pos}
            view={view}
          />
        </Overlay>
      )}
      <Modal
        afterClose={(): void => view.focus()}
        destroyOnHidden
        footer={null}
        onCancel={(): void => setCreating(false)}
        open={creating}
        title={t(`${I18N_PREFIX}.newReference`)}
        width={800}
      >
        {creating && (
          <CitationForm
            format={formatReference}
            initial={{}}
            onCancel={(): void => setCreating(false)}
            onSave={create}
            styleName={styleName}
          />
        )}
      </Modal>
    </>
  )
}
// #endregion ui callout overlay

// #region ui version chooser
const Choose = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1.5)};
`

const Versions = styled(Radio.Group)`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
`

const VersionLabel = styled.span`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
`

type VersionChooserProps = {
  onApply: (version: Version) => void
  onEdit: () => void
  onSelect: (key: string) => void
  selected: Version
  styleName?: string
  versions: Version[]
}

const VersionChooser = ({
  onApply,
  onEdit,
  onSelect,
  selected,
  styleName,
  versions,
}: VersionChooserProps): ReactNode => {
  const { t } = useTranslation()

  return (
    <Choose>
      <CitationStyleBadge styleName={styleName} />
      <Versions
        onChange={(event): void => onSelect(event.target.value)}
        value={selected.key}
      >
        {versions.map(version => (
          <Radio key={version.key} value={version.key}>
            <div dangerouslySetInnerHTML={{ __html: sanitize(version.html) }} />
            <VersionLabel>
              {t(`${I18N_PREFIX}.versions.${version.label}`)}
            </VersionLabel>
          </Radio>
        ))}
      </Versions>
      <Modal.footer>
        <ButtonGroup justify="right">
          {selected.key !== 'original' && (
            <Button onClick={onEdit}>{t(`${I18N_PREFIX}.edit`)}</Button>
          )}
          <Button onClick={(): void => onApply(selected)} type="primary">
            {t(`${I18N_PREFIX}.apply`)}
          </Button>
        </ButtonGroup>
      </Modal.footer>
    </Choose>
  )
}
// #endregion ui version chooser

// #region ui reference overlay
const versionOf = (versions: Version[], current: Csl): Version | undefined =>
  versions.find(
    version =>
      version.csl?.formattedCitation &&
      textOf(version.csl.formattedCitation) ===
        textOf(current.formattedCitation ?? ''),
  )

const versionsFrom = (
  structures: Structures,
  current?: Csl | null,
): Version[] => {
  const result: Version[] = [
    {
      key: 'original',
      label: 'original',
      csl: null,
      html: structures.original,
    },
  ]

  if (structures.anyStyle && structures.anyStyle.formattedCitation)
    result.push({
      key: 'anystyle',
      label: 'anyStyle',
      csl: structures.anyStyle,
      html: structures.anyStyle.formattedCitation,
    })

  if (
    !Array.isArray(structures.datacite) &&
    structures.datacite.formattedCitation
  )
    result.push({
      key: 'datacite',
      label: 'datacite',
      csl: structures.datacite,
      html: structures.datacite.formattedCitation,
    })

  structures.crossRef.forEach((csl, index) => {
    if (csl?.formattedCitation)
      result.push({
        key: `crossref-${index}`,
        label: 'crossRef',
        csl,
        html: csl.formattedCitation,
      })
  })

  if (structures.custom && structures.custom.formattedCitation)
    result.push({
      key: 'custom',
      label: 'custom',
      csl: structures.custom,
      html: structures.custom.formattedCitation,
    })

  if (current?.formattedCitation && !versionOf(result, current))
    result.push({
      key: 'current',
      label: 'current',
      csl: current,
      html: current.formattedCitation,
    })

  return result
}

const selectedVersion = (
  versions: Version[],
  current: Csl | null | undefined,
  html: string,
): string =>
  (current?.formattedCitation && versionOf(versions, current)?.key) ||
  versions.find(v => textOf(v.html) === textOf(html))?.key ||
  'original'

const ActionButtons = styled.div`
  align-items: center;
  display: flex;
  gap: ${grid(1)};
`

type ReferenceOverlayProps = {
  active: boolean
  canLookUp: boolean
  formatReference?: FormatReference
  node: Node
  pos: number
  styleName?: string
  view: EditorView
}

const ReferenceOverlay = ({
  active,
  canLookUp,
  formatReference,
  node,
  pos,
  styleName,
  view,
}: ReferenceOverlayProps): ReactNode => {
  const { t } = useTranslation()
  const refId: string = node.attrs.refId
  const status = referenceStatus(node, pendingLookups(view.state))
  const html = `<p class="ref">${referenceHtml(view.state, node)}</p>`
  const structures = structuresOf(node, originalOf(view.state, node))
  const currentStructure: Csl | null = isStructured(node.attrs.structure)
    ? node.attrs.structure
    : null

  const versions = versionsFrom(structures, currentStructure)

  const [mode, setMode] = useState<'closed' | 'choose' | 'edit'>('closed')
  const [editFromChooser, setEditFromChooser] = useState(false)

  const [choice, setChoice] = useState(() =>
    selectedVersion(versions, currentStructure, html),
  )

  const selected = versions.find(v => v.key === choice) ?? versions[0]

  const open = (next: 'choose' | 'edit'): void => {
    setChoice(selectedVersion(versions, currentStructure, html))
    setEditFromChooser(false)
    setMode(next)
  }

  const update = (attrs: Record<string, unknown>, content: string): void => {
    const current = findReferenceById(view.state.doc, refId)
    if (!current) return

    updateReference(
      current.pos,
      attrs,
      referenceContentFrom(view.state, content),
    )(view.state, view.dispatch)
  }

  const apply = (csl: Csl | null, content: string, extra = {}): void => {
    update(
      {
        structure: csl ?? {},
        valid: true,
        needsValidation: false,
        needsReview: false,
        citationNumber: csl?.['citation-number'] || node.attrs.citationNumber,
        ...extra,
      },
      content,
    )
    setMode('closed')
  }

  const saveCustom = (csl: Csl): void => {
    const known = versions.some(
      v => v.csl && v.csl.formattedCitation === csl.formattedCitation,
    )

    apply(csl, csl.formattedCitation ?? '', {
      possibleStructures: { ...structures, custom: known ? '' : csl },
    })
  }

  return (
    <>
      {active && mode === 'closed' && (
        <Overlay
          className="reference-overlay"
          from={pos}
          label={t(`${I18N_PREFIX}.reference`)}
          placement={['bottomLeft', 'topLeft']}
          to={pos + node.nodeSize}
        >
          <ActionButtons>
            {status === 'unchecked' && canLookUp && (
              <Button
                icon={<Search />}
                onClick={(): void => requestLookup(view, refId)}
                size="medium"
              >
                {t(`${I18N_PREFIX}.check`)}
              </Button>
            )}
            <Button
              disabled={status === 'checking'}
              icon={<Swap />}
              onClick={(): void => open('choose')}
              size="medium"
            >
              {t(`${I18N_PREFIX}.chooseVersion`)}
            </Button>
            <Button
              disabled={status === 'checking'}
              icon={<Edit />}
              onClick={(): void => open('edit')}
              size="medium"
            >
              {t(`${I18N_PREFIX}.edit`)}
            </Button>
          </ActionButtons>
        </Overlay>
      )}
      <Modal
        afterClose={(): void => view.focus()}
        destroyOnHidden
        footer={null}
        onCancel={(): void => setMode('closed')}
        open={mode !== 'closed'}
        title={t(
          mode === 'edit'
            ? `${I18N_PREFIX}.editReference`
            : `${I18N_PREFIX}.selectReference`,
        )}
        width={800}
      >
        {mode === 'choose' && (
          <VersionChooser
            onApply={(version): void => apply(version.csl, version.html)}
            onEdit={(): void => {
              setEditFromChooser(true)
              setMode('edit')
            }}
            onSelect={setChoice}
            selected={selected}
            styleName={styleName}
            versions={versions}
          />
        )}
        {mode === 'edit' && (
          <CitationForm
            cancelLabel={editFromChooser ? t(`${I18N_PREFIX}.back`) : undefined}
            format={formatReference}
            initial={selected.csl ?? node.attrs.structure ?? {}}
            onCancel={(): void =>
              setMode(editFromChooser ? 'choose' : 'closed')
            }
            onSave={saveCustom}
            styleName={styleName}
          />
        )}
      </Modal>
    </>
  )
}
// #endregion ui reference overlay

const styles = (showNumbers: boolean): RuleSet => css`
  :where(&) span.callout {
    color: ${th('colorPrimary')};
    cursor: pointer;
    padding: 0 ${grid(1)};
  }

  :where(&) span.callout.missing-reference {
    border-bottom: 2px solid ${th('colorError')};
    color: ${th('colorError')};
  }

  :where(&) span.callout.numeric {
    font-size: ${th('fontSizeBaseSmaller')};
    vertical-align: super;
  }

  :where(&) span.callout.ProseMirror-selectednode {
    background: ${th('colorPrimaryVeryLight')};
    outline: none;
  }

  :where(&) p.ref {
    display: flow-root;
    padding-left: calc(1em + ${grid(1)});
    text-indent: calc(-1em - ${grid(1)});
  }

  :where(&) p.ref.current {
    background: ${th('colorPrimaryVeryLight')};
  }

  :where(&) p.ref .reference-marks {
    font-family: ${th('fontInterface')};
    user-select: none;
  }

  ${showNumbers
    ? css`
        :where(&) p.ref:not([data-citation-number=''])::before {
          content: attr(data-citation-number) '. ';
        }
      `
    : ''}
`

export type CitationConfig = LookupOptions & {
  formatCallouts?: FormatCallouts
  formatReference?: FormatReference
  readOnly?: boolean
  styleName?: string
}

const citation = ({
  formatCallouts,
  formatReference,
  readOnly = false,
  styleName,
  ...lookup
}: CitationConfig = {}): WaxFeature => {
  const canLookUp = !readOnly && !!lookup.findReference

  const CitationOverlay = (): ReactNode => {
    const { view, state } = useWax()
    const editable = !readOnly && !!view?.editable
    const callout = editable ? calloutAt(state) : undefined
    const reference = editable ? referenceAt(state) : undefined

    return (
      <>
        <ReferenceStatuses />
        {view && callout && (
          <CalloutOverlay
            formatReference={formatReference}
            key={callout.node.attrs.id}
            node={callout.node}
            pos={callout.pos}
            styleName={styleName}
            view={view}
          />
        )}
        {view && reference && (
          <ReferenceOverlay
            active={referenceFocus.isReady(state)}
            canLookUp={canLookUp}
            formatReference={formatReference}
            key={reference.node.attrs.refId}
            node={reference.node}
            pos={reference.pos}
            styleName={styleName}
            view={view}
          />
        )}
      </>
    )
  }

  return {
    name: 'citation',
    styles: styles(!styleName),
    overlay: CitationOverlay,
    nodes: { reference: referenceNode, callout: calloutNode },
    plugins: () => ({
      calloutNumbering: numberingPlugin(formatCallouts),
      calloutQuery: queryPlugin(),
      atomicCallouts: atomicCallouts(),
      referenceLookup: lookupPlugin(canLookUp ? lookup : null),
      referenceFocus: referenceFocus.plugin(),
    }),
  }
}

export default citation
