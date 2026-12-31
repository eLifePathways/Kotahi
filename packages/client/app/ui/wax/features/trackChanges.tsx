import type { ReactNode } from 'react'
import { isHistoryTransaction } from 'prosemirror-history'
import {
  NodeRange,
  Slice,
  type Attrs,
  type Mark,
  type MarkSpec,
  type MarkType,
  type Node,
  type NodeSpec,
} from 'prosemirror-model'
import {
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from 'prosemirror-state'
import {
  AddMarkStep,
  liftTarget,
  Mapping,
  RemoveMarkStep,
  ReplaceAroundStep,
  ReplaceStep,
  replaceStep,
  type Step,
  type StepMap,
} from 'prosemirror-transform'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { grid, th, uuid } from '@coko/client'
import styled, { css, keyframes } from 'styled-components'

import { Check, Close } from '../../base/Icons'
import Button from '../../shared/Button'
import ButtonGroup from '../../shared/ButtonGroup'

import { parseFormatList, parseTracks } from './helpers'
import {
  Overlay,
  overlayFocus,
  useWax,
  type SelectionAction,
  type WaxFeature,
} from '../editor'

export type TrackingUser = {
  userId: string
  username: string
}

type Permission = { accept: boolean; reject: boolean }

export type TrackPermissions = { own: Permission; others: Permission }

export type TrackChangesConfig = {
  enabled: boolean
  user?: TrackingUser
  permissions?: TrackPermissions
}

const trackMarkSpec = (className: string, formats = false): MarkSpec => ({
  attrs: {
    class: { default: className },
    id: { default: '' },
    user: { default: 0 },
    username: { default: '' },
    date: { default: 0 },
    ...(formats ? { before: { default: [] }, after: { default: [] } } : {}),
    group: { default: '' },
    viewid: { default: '' },
  },
  inclusive: false,
  excludes: '',
  group: 'track',
  parseDOM: [
    {
      tag: `span.${className}`,
      getAttrs: (dom: HTMLElement) => ({
        class: dom.getAttribute('class'),
        id: dom.dataset.id,
        user: dom.dataset.user,
        username: dom.dataset.username,
        date: parseInt(dom.dataset.date, 10),
        ...(formats
          ? {
              before: parseFormatList(dom.dataset.before),
              after: parseFormatList(dom.dataset.after),
            }
          : {}),
        group: dom.dataset.group,
        viewid: dom.dataset.viewid,
      }),
    },
  ],
  toDOM: mark => [
    'span',
    {
      class: mark.attrs.class,
      'data-id': mark.attrs.id,
      'data-user': mark.attrs.user,
      'data-username': mark.attrs.username,
      'data-date': mark.attrs.date,
      ...(formats
        ? {
            'data-before': JSON.stringify(mark.attrs.before),
            'data-after': JSON.stringify(mark.attrs.after),
          }
        : {}),
      'data-group': mark.attrs.group,
      'data-viewid': mark.attrs.viewid,
    },
  ],
})

const insertionSpec = trackMarkSpec('insertion')
const deletionSpec = trackMarkSpec('deletion')
const formatChangeSpec = trackMarkSpec('format-change', true)

const removeNode = (
  tr: Transaction,
  node: Node,
  nodePos: number,
  map: Mapping,
): boolean => {
  const newNodePos = map.map(nodePos)

  if (!node.isTextblock) {
    const step = replaceStep(tr.doc, newNodePos, newNodePos + node.nodeSize)
    if (!step) return false
    tr.step(step)
    map.appendMap(step.getMap())
    return true
  }

  const selectionBefore = Selection.findFrom(tr.doc.resolve(newNodePos), -1)
  // The first block has nothing before it to join with: remove it instead,
  // unless it is the only block.
  if (!selectionBefore) {
    const current = tr.doc.nodeAt(newNodePos)
    if (!current || tr.doc.childCount < 2) return false
    const step = replaceStep(tr.doc, newNodePos, newNodePos + current.nodeSize)
    if (!step) return false
    tr.step(step)
    map.appendMap(step.getMap())
    return true
  }
  const start = selectionBefore.$anchor.pos
  const end = newNodePos + 1

  const delStep = replaceStep(tr.doc, start, end)

  tr.step(delStep)
  map.appendMap(delStep.getMap())
  return false
}

const unwrapNode = (
  tr: Transaction,
  node: Node,
  nodePos: number,
  map: Mapping,
): boolean => {
  if (node.isTextblock || !node.content.size) return false
  const $start = tr.doc.resolve(map.map(nodePos) + 1)
  const $end = tr.doc.resolve($start.pos + node.content.size)
  const range = new NodeRange($start, $end, $start.depth)
  const target = liftTarget(range)
  if (target === null) return false

  const stepCount = tr.steps.length
  tr.lift(range, target)
  tr.steps.slice(stepCount).forEach(step => map.appendMap(step.getMap()))
  return true
}

const isAllowed = (
  change: Attrs,
  user: TrackingUser,
  permissions: TrackPermissions,
  action: keyof Permission,
): boolean =>
  String(change.user) === String(user.userId)
    ? permissions.own[action]
    : permissions.others[action]

type ChangeType = 'insertion' | 'deletion' | 'format_change' | 'block_change'

const allTypes: ChangeType[] = [
  'insertion',
  'deletion',
  'format_change',
  'block_change',
]

const markOf = (node: Node, name: string): Mark | undefined =>
  node.marks.find(mark => mark.type.name === name)

const trackOf = (node: Node, type: ChangeType): Attrs | undefined =>
  node.attrs.track?.find((track: Attrs) => track.type === type)

type Scope = { id?: string; user?: string }

const ownMark = (node: Node, name: string, scope: Scope): Mark | undefined => {
  const mark = markOf(node, name)
  if (!mark) return undefined
  if (scope.id && mark.attrs.id !== scope.id) return undefined
  if (scope.user && String(mark.attrs.user) !== scope.user) return undefined
  return mark
}

const withoutTrack = (track: Attrs[], type: ChangeType): Attrs[] =>
  track.filter(entry => entry.type !== type)

const hasTextWithout = (node: Node, markName: string): boolean => {
  let found = false

  node.descendants(child => {
    if (child.isText && !markOf(child, markName)) found = true
    return !found
  })

  return found
}

const hasLeaf = (node: Node): boolean => {
  let found = false

  node.descendants(child => {
    if (child.isLeaf) found = true
    return !found
  })

  return found
}

const acceptRange =
  (
    from: number,
    to: number,
    user: TrackingUser,
    permissions: TrackPermissions,
    types: ChangeType[] = allTypes,
    scope: Scope = {},
  ): Command =>
  (state, dispatch) => {
    const { tr } = state
    const wants = (type: ChangeType): boolean => types.includes(type)

    tr.setMeta('AcceptReject', true)
    const map = new Mapping()

    const allowedTrack = (node: Node, type: ChangeType): Attrs | undefined => {
      const change = wants(type) ? trackOf(node, type) : undefined
      return change && isAllowed(change, user, permissions, 'accept')
        ? change
        : undefined
    }

    state.doc.nodesBetween(from, to, (node, pos) => {
      const start = (): number => map.map(Math.max(pos, from))
      const end = (): number => map.map(Math.min(pos + node.nodeSize, to))

      if (!node.isInline) {
        const original: Attrs[] = node.attrs.track
        if (!original?.length) return true
        let track = original

        const deletion = allowedTrack(node, 'deletion')

        if (deletion) {
          if (deletion.unwrap && unwrapNode(tr, node, pos, map)) return true

          if (!hasTextWithout(node, 'deletion')) {
            return !removeNode(tr, node, pos, map)
          }

          track = withoutTrack(track, 'deletion')
        }

        if (allowedTrack(node, 'insertion'))
          track = withoutTrack(track, 'insertion')
        if (allowedTrack(node, 'block_change'))
          track = withoutTrack(track, 'block_change')

        if (track.length !== original.length)
          tr.setNodeMarkup(
            map.map(pos),
            null,
            { ...node.attrs, track },
            node.marks,
          )

        return true
      }

      const deletion = wants('deletion') && ownMark(node, 'deletion', scope)
      const insertion = wants('insertion') && ownMark(node, 'insertion', scope)
      const formatChange =
        wants('format_change') && ownMark(node, 'format_change', scope)

      if (deletion) {
        if (!isAllowed(deletion.attrs, user, permissions, 'accept'))
          return false
        const step = new ReplaceStep(start(), end(), Slice.empty)
        tr.step(step)
        map.appendMap(step.getMap())
      } else if (insertion) {
        if (!isAllowed(insertion.attrs, user, permissions, 'accept'))
          return false
        tr.step(new RemoveMarkStep(start(), end(), insertion))
      } else if (formatChange) {
        if (!isAllowed(formatChange.attrs, user, permissions, 'accept'))
          return false
        tr.step(new RemoveMarkStep(start(), end(), formatChange))
      }

      return false
    })
    if (tr.steps.length && dispatch) dispatch(tr)
    return tr.steps.length > 0
  }

const rejectRange =
  (
    from: number,
    to: number,
    user: TrackingUser,
    permissions: TrackPermissions,
    types: ChangeType[] = allTypes,
    scope: Scope = {},
  ): Command =>
  (state, dispatch) => {
    const { tr } = state
    const wants = (type: ChangeType): boolean => types.includes(type)

    tr.setMeta('AcceptReject', true)
    const map = new Mapping()

    const allowedTrack = (node: Node, type: ChangeType): Attrs | undefined => {
      const change = wants(type) ? trackOf(node, type) : undefined
      return change && isAllowed(change, user, permissions, 'reject')
        ? change
        : undefined
    }

    state.doc.nodesBetween(from, to, (node, pos) => {
      const start = (): number => map.map(Math.max(pos, from))
      const end = (): number => map.map(Math.min(pos + node.nodeSize, to))

      if (!node.isInline) {
        const original: Attrs[] = node.attrs.track
        if (!original?.length) return true
        let track = original

        if (allowedTrack(node, 'insertion')) {
          if (!hasTextWithout(node, 'insertion')) {
            return !removeNode(tr, node, pos, map)
          }

          if (unwrapNode(tr, node, pos, map)) return true

          track = withoutTrack(track, 'insertion')
        }

        if (allowedTrack(node, 'deletion'))
          track = withoutTrack(track, 'deletion')

        const blockChange = allowedTrack(node, 'block_change')

        if (blockChange) {
          track = withoutTrack(track, 'block_change')
          tr.setNodeMarkup(
            map.map(pos),
            state.schema.nodes[blockChange.before.type],
            { ...node.attrs, ...blockChange.before.attrs, track },
            node.marks,
          )
        } else if (track.length !== original.length) {
          tr.setNodeMarkup(
            map.map(pos),
            null,
            { ...node.attrs, track },
            node.marks,
          )
        }

        return true
      }

      const deletion = wants('deletion') && ownMark(node, 'deletion', scope)
      const insertion = wants('insertion') && ownMark(node, 'insertion', scope)
      const formatChange =
        wants('format_change') && ownMark(node, 'format_change', scope)

      if (deletion) {
        if (!isAllowed(deletion.attrs, user, permissions, 'reject'))
          return false
        tr.step(new RemoveMarkStep(start(), end(), deletion))
      } else if (insertion) {
        if (!isAllowed(insertion.attrs, user, permissions, 'reject'))
          return false
        const step = new ReplaceStep(start(), end(), Slice.empty)
        tr.step(step)
        map.appendMap(step.getMap())
      } else if (formatChange) {
        if (!isAllowed(formatChange.attrs, user, permissions, 'reject'))
          return false
        formatChange.attrs.before.forEach((name: string) => {
          tr.step(
            new AddMarkStep(start(), end(), state.schema.marks[name].create()),
          )
        })
        formatChange.attrs.after.forEach((name: string) => {
          const added = markOf(node, name)
          if (added) tr.step(new RemoveMarkStep(start(), end(), added))
        })
        tr.step(new RemoveMarkStep(start(), end(), formatChange))
      }

      return false
    })
    if (tr.steps.length && dispatch) dispatch(tr)
    return tr.steps.length > 0
  }

const blockName = (type: string): string =>
  ({
    bulletlist: 'bullet list',
    orderedlist: 'numbered list',
    list_item: 'list item',
  })[type] ?? type.replace(/^heading(\d)$/, 'heading $1').replace(/_/g, ' ')

const blockChangeLabel = (track: Attrs, node: Node): string => {
  if (track.type === 'insertion') return 'Block inserted'
  if (track.type === 'deletion')
    return track.unwrap ? 'Wrapper removed' : 'Block deleted'
  const before = track.before?.type
  const now = blockName(node.type.name)

  return before
    ? `Changed from ${blockName(before)} to ${now}`
    : `Changed to ${now}`
}

const blockTrackOf = (node: Node): Attrs | undefined =>
  node.attrs.track?.find((track: Attrs) =>
    ['block_change', 'insertion', 'deletion'].includes(track.type),
  )

export type TrackedChange = {
  id: string
  type: ChangeType
  block: boolean
  user: string
  from: number
  to: number
  username: string
  date: number
  text: string
  label: string
  unwrap?: boolean
}

const trackTypes = ['insertion', 'deletion', 'format_change'] as const

const markNames: Record<string, string> = {
  strong: 'bold',
  em: 'italic',
  underline: 'underline',
  strikethrough: 'strikethrough',
  subscript: 'subscript',
  superscript: 'superscript',
  code: 'code',
  smallcaps: 'small caps',
}

const listOf = (names: string[]): string =>
  names.map(name => markNames[name] ?? name).join(', ')

const formatLabel = (attrs: Attrs): string => {
  const before: string[] = attrs.before ?? []
  const after: string[] = attrs.after ?? []
  const added = after.filter(name => !before.includes(name))
  const removed = before.filter(name => !after.includes(name))

  const parts = [
    added.length ? `added ${listOf(added)}` : '',
    removed.length ? `removed ${listOf(removed)}` : '',
  ].filter(Boolean)

  return parts.length ? `Formatted: ${parts.join(', ')}` : 'Formatted'
}

const inlineLabels = {
  insertion: 'Inserted',
  deletion: 'Deleted',
} as const

const bridged = (
  changes: TrackedChange[],
  change: TrackedChange,
  pos: number,
): boolean => {
  let reached = change.to

  changes
    .slice(changes.indexOf(change) + 1)
    .filter(other => !other.block && other.type === change.type)
    .forEach(other => {
      if (other.from <= reached) reached = Math.max(reached, other.to)
    })

  return reached >= pos
}

const changeCache = new WeakMap<Node, TrackedChange[]>()

export const findTrackedChanges = (doc: Node): TrackedChange[] => {
  const cached = changeCache.get(doc)
  if (cached) return cached

  const changes: TrackedChange[] = []
  const covering: { to: number; type: string; user: string }[] = []

  doc.descendants((node, pos) => {
    while (covering.length && covering.at(-1).to <= pos) covering.pop()
    const cover = covering.at(-1)

    if (!node.isInline) {
      const track = blockTrackOf(node)
      if (!track || cover?.type === track.type) return true

      changes.push({
        id: node.attrs.id,
        type: track.type,
        block: true,
        from: pos,
        to: pos + node.nodeSize,
        user: String(track.user ?? ''),
        username: track.username,
        date: track.date,
        text: node.textContent,
        label: blockChangeLabel(track, node),
        unwrap: !!track.unwrap,
      })

      if (track.type !== 'block_change' && !track.unwrap)
        covering.push({
          to: pos + node.nodeSize,
          type: track.type,
          user: String(track.user ?? ''),
        })

      return true
    }

    node.marks.forEach(mark => {
      const type = trackTypes.find(t => t === mark.type.name)
      if (
        !type ||
        (cover?.type === type && cover.user === String(mark.attrs.user ?? ''))
      )
        return
      const text = node.isText ? node.text : ''

      const last = changes.findLast(
        change =>
          !change.block &&
          change.type === type &&
          change.id === mark.attrs.id &&
          (change.to === pos || (!!change.id && bridged(changes, change, pos))),
      )

      if (last) {
        last.text =
          last.to === pos
            ? last.text + text
            : doc.textBetween(last.from, pos + node.nodeSize)
        last.to = pos + node.nodeSize
      } else {
        changes.push({
          id: mark.attrs.id,
          type,
          block: false,
          from: pos,
          to: pos + node.nodeSize,
          user: String(mark.attrs.user ?? ''),
          username: mark.attrs.username,
          date: mark.attrs.date,
          text,
          label:
            type === 'format_change'
              ? formatLabel(mark.attrs)
              : inlineLabels[type],
        })
      }
    })

    return false
  })

  changeCache.set(doc, changes)
  return changes
}

const lengthOf = (change: TrackedChange): number => change.to - change.from

export const changeAt = (
  state: EditorState,
  pos = state.selection.from,
): TrackedChange | undefined => {
  const changes = findTrackedChanges(state.doc)

  const inline = changes
    .filter(c => !c.block && c.from <= pos && pos <= c.to)
    .sort(
      (a, b) => +(a.to === pos) - +(b.to === pos) || lengthOf(a) - lengthOf(b),
    )

  if (inline.length) return inline[0]

  return changes
    .filter(c => c.block && c.from < pos && pos < c.to)
    .sort((a, b) => lengthOf(a) - lengthOf(b))[0]
}

const sameChange = (a: TrackedChange, b: TrackedChange): boolean =>
  a.from === b.from && a.to === b.to && a.type === b.type

const changeElement = (
  view: EditorView,
  change: TrackedChange,
): Element | null => {
  if (change.block) {
    const dom = view.nodeDOM(change.from)
    return dom instanceof Element ? dom : null
  }

  const { node } = view.domAtPos(Math.min(change.from + 1, change.to))
  return node instanceof Element ? node : node.parentElement
}

const goToChange =
  (step: 1 | -1): Command =>
  (state, dispatch, view) => {
    if (changesHidden(state)) return false
    const changes = findTrackedChanges(state.doc)
    if (!changes.length) return false
    if (!dispatch) return true

    const pos = state.selection.from
    const here = changeAt(state)
    const index = here ? changes.findIndex(c => sameChange(c, here)) : -1
    const nearest = (): TrackedChange =>
      step === 1
        ? (changes.find(c => c.from > pos) ?? changes[0])
        : (changes.findLast(c => c.from < pos) ?? changes.at(-1))

    const target =
      index >= 0
        ? changes[(index + step + changes.length) % changes.length]
        : nearest()

    const inside = target.block ? target.from + 1 : target.from
    const selection = Selection.near(state.doc.resolve(inside))

    if (!view) {
      dispatch(state.tr.setSelection(selection).scrollIntoView())
      return true
    }

    dispatch(state.tr.setSelection(selection))
    changeElement(view, target)?.scrollIntoView({ block: 'center' })
    return true
  }

export const goToNextChange = goToChange(1)

export const goToPreviousChange = goToChange(-1)

const scopeOf = (change: TrackedChange): Scope =>
  change.block
    ? { user: change.user || undefined }
    : { id: change.id || undefined }

export const acceptChange = (
  change: TrackedChange,
  user: TrackingUser,
  permissions: TrackPermissions,
): Command =>
  acceptRange(
    change.from,
    change.to,
    user,
    permissions,
    [change.type],
    scopeOf(change),
  )

export const rejectChange = (
  change: TrackedChange,
  user: TrackingUser,
  permissions: TrackPermissions,
): Command =>
  rejectRange(
    change.from,
    change.to,
    user,
    permissions,
    [change.type],
    scopeOf(change),
  )

export const setChangesVisible =
  (show: boolean): Command =>
  (state, dispatch) => {
    if (!hideShowKey.getState(state)) return false
    if (dispatch) dispatch(state.tr.setMeta(hideShowKey, { hidden: !show }))

    return true
  }

type StepContext = {
  state: EditorState
  tr: Transaction
  newTr: Transaction
  map: Mapping
  doc: Node
  user: TrackingUser
  date: number
  group: string
  viewId: string
}

const changeIdentity = (
  doc: Node,
  from: number,
  to: number,
  type: MarkType,
  user: TrackingUser,
  date: number,
): { id: string; date: number } => {
  const neighbours = [doc.resolve(from).nodeBefore, doc.resolve(to).nodeAfter]

  const mark = neighbours
    .flatMap(node => node?.marks ?? [])
    .find(
      candidate =>
        candidate.type === type &&
        String(candidate.attrs.user) === String(user.userId) &&
        candidate.attrs.id,
    )

  return mark
    ? { id: mark.attrs.id, date: mark.attrs.date }
    : { id: uuid(), date }
}

const undeleteOwnBlocks = (
  tr: Transaction,
  pos: number,
  user: TrackingUser,
): void => {
  const $pos = tr.doc.resolve(pos)
  const own = (entry: Attrs): boolean =>
    entry.type === 'deletion' && String(entry.user) === String(user.userId)

  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth)
    const track: Attrs[] | undefined = node.attrs.track

    if (track?.some(own))
      tr.setNodeMarkup(
        $pos.before(depth),
        null,
        { ...node.attrs, track: track.filter(entry => !own(entry)) },
        node.marks,
      )
  }
}

const trackEntry = (
  type: string,
  user: TrackingUser,
  date: number,
  extra: Attrs,
): Attrs => ({
  type,
  user: user.userId,
  username: user.username,
  date,
  ...extra,
})

const setBlockTrack = (
  tr: Transaction,
  pos: number,
  node: Node,
  track: Attrs[],
  group: string,
  viewId: string | undefined,
): void => {
  tr.setNodeMarkup(
    pos,
    null,
    { ...node.attrs, track, group, id: uuid(), viewid: viewId },
    node.marks,
  )
}

const markInsertion = (
  tr: Transaction,
  from: number,
  to: number,
  user: TrackingUser,
  date: number,
  group: string,
  viewId: string,
): void => {
  tr.removeMark(from, to, tr.doc.type.schema.marks.deletion)
  tr.removeMark(from, to, tr.doc.type.schema.marks.insertion)

  const { insertion } = tr.doc.type.schema.marks
  const insertionMark = insertion.create({
    user: user.userId,
    username: user.username,
    ...changeIdentity(tr.doc, from, to, insertion, user, date),
  })

  tr.addMark(from, to, insertionMark)
  undeleteOwnBlocks(tr, from, user)
  // Add insertion mark also to block nodes (figures, text blocks) but not table cells/rows and lists.
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (
      pos < from ||
      ['bullet_list', 'ordered_list'].includes(node.type.name)
    ) {
      return true
    }

    if (node.isInline || ['table_row', 'table_cell'].includes(node.type.name)) {
      return false
    }

    if (node.attrs.track) {
      const track = [
        trackEntry('insertion', user, date, { group, viewid: viewId }),
      ]

      setBlockTrack(tr, pos, node, track, group, viewId)
    }

    if (node.type.name === 'table') {
      // A table was inserted. We don't add track marks to elements inside of it.
      return false
    }

    return undefined
  })
}

const markDeletion = (
  tr: Transaction,
  from: number,
  to: number,
  user: TrackingUser,
  date: number,
  group: string,
  viewId?: string,
): Mapping => {
  const { deletion } = tr.doc.type.schema.marks
  const deletionMark = deletion.create({
    user: user.userId,
    username: user.username,
    ...changeIdentity(tr.doc, from, to, deletion, user, date),
  })

  const deletionMap = new Mapping()

  const textblockGoes = (node: Node, pos: number): boolean =>
    node.isTextblock &&
    node.content.size > 0 &&
    from <= pos &&
    pos + node.nodeSize - 1 <= to

  let replacesTextblock = false

  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (textblockGoes(node, pos)) replacesTextblock = true
    return !node.isTextblock
  })

  const fullyInside = (node: Node, pos: number): boolean =>
    from <= pos && pos + node.nodeSize <= to

  let deletedTableEnd = -1

  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isInline && pos < deletedTableEnd) return undefined

    if (node.type.spec.tableRole === 'wrapper' && node.attrs.track) {
      if (!fullyInside(node, pos)) return undefined

      const track: Attrs[] = node.attrs.track
      const ownInsertion = track.some(
        entry =>
          entry.type === 'insertion' &&
          String(entry.user) === String(user.userId),
      )

      if (ownInsertion) {
        removeNode(tr, node, pos, deletionMap)
        return false
      }

      if (!track.some(entry => entry.type === 'deletion'))
        setBlockTrack(
          tr,
          deletionMap.map(pos),
          node,
          [
            ...track,
            trackEntry('deletion', user, date, { group, viewid: viewId }),
          ],
          group,
          viewId,
        )

      deletedTableEnd = pos + node.nodeSize
      return undefined
    }

    if (node.type.name.includes('table')) {
      return undefined
    }

    if (
      node.isInline &&
      node.marks.find(
        mark =>
          mark.type.name === 'insertion' &&
          mark.attrs.user.toString() === user.userId.toString(),
      )
    ) {
      const removeStep = new ReplaceStep(
        deletionMap.map(Math.max(from, pos)),
        deletionMap.map(Math.min(to, pos + node.nodeSize)),
        Slice.empty,
      )
      if (!tr.maybeStep(removeStep).failed) {
        deletionMap.appendMap(removeStep.getMap())
      }
    } else if (
      node.isInline &&
      !node.marks.find(mark => mark.type.name === 'deletion')
    ) {
      tr.addMark(
        deletionMap.map(Math.max(from, pos)),
        deletionMap.map(Math.min(to, pos + node.nodeSize)),
        deletionMark,
      )
    } else if (
      node.attrs.track &&
      !node.attrs.track.find(trackAttr => trackAttr.type === 'deletion') &&
      !['bullet_list', 'ordered_list'].includes(node.type.name)
    ) {
      if (
        node.attrs.track.find(
          trackAttr =>
            trackAttr.type === 'insertion' &&
            String(trackAttr.user) === String(user.userId),
        )
      ) {
        if (!node.isTextblock && !hasLeaf(node)) {
          removeNode(tr, node, pos, deletionMap)
          return false
        }

        if (node.isTextblock && node.nodeSize === 2) {
          removeNode(tr, node, pos, deletionMap)
          return undefined
        }

        if (!node.isTextblock || to >= pos + node.nodeSize) {
          const removeStep = new ReplaceStep(
            deletionMap.map(Math.max(from, pos)),
            deletionMap.map(Math.min(to, pos + node.nodeSize)),
            Slice.empty,
          )

          if (!tr.maybeStep(removeStep).failed) {
            deletionMap.appendMap(removeStep.getMap())
          }
        }
      }

      let counter = 2
      node.content.forEach(item => {
        item.marks.forEach(mark => {
          if (mark.type.name === 'deletion') {
            counter += item.nodeSize
          }
        })
      })

      if (
        (node.content.size === 0 && !replacesTextblock) ||
        (node.content.size > 0 && counter === node.nodeSize) ||
        fullyInside(node, pos) ||
        textblockGoes(node, pos) ||
        node.type.name === 'figure'
      ) {
        const track = [
          ...node.attrs.track,
          trackEntry('deletion', user, date, { group, viewid: viewId }),
        ]
        setBlockTrack(tr, deletionMap.map(pos), node, track, group, viewId)
      }
    }

    return undefined
  })

  return deletionMap
}

const markWrapping = (
  tr: Transaction,
  pos: number,
  oldNode: Node,
  newNode: Node,
  user: TrackingUser,
  date: number,
  group: string,
  viewId: string,
): void => {
  let track = oldNode.attrs.track.slice()
  let blockTrack = track.find(t => t.type === 'block_change')

  if (blockTrack) {
    track = track.filter(t => t !== blockTrack)
    if (
      blockTrack.before.type !== newNode.type.name ||
      blockTrack.before.attrs.level !== newNode.attrs.level
    ) {
      blockTrack = trackEntry('block_change', user, date, {
        before: blockTrack.before,
      })
      track.push(blockTrack)
    }
  } else {
    const attrs = { ...oldNode.attrs }
    if (attrs.id) delete attrs.id
    if (attrs.track) delete attrs.track

    blockTrack = trackEntry('block_change', user, date, {
      before: { type: oldNode.type.name, attrs },
    })
    track.push(blockTrack)
  }
  setBlockTrack(tr, pos, newNode, track, group, viewId)
}

const lastMarkEndInSelection = (
  state: EditorState,
  markType: MarkType,
): number | undefined => {
  const { from, to } = state.selection
  let end: number | undefined

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.marks.some(mark => mark.type === markType))
      end = pos + node.nodeSize
  })

  return end
}

const trackReplaceStep = (
  { state, tr, newTr, map, user, date, group, viewId }: StepContext,
  step: ReplaceStep,
  originalStep?: Step,
  originalStepIndex?: number,
): void => {
  const positionTo =
    lastMarkEndInSelection(state, state.schema.marks.deletion) ?? step.to

  const newStep = new ReplaceStep(
    positionTo, // We insert all the same steps, but with "from"/"to" both set to "to" in order not to delete content. Mapped as needed.
    positionTo,
    step.slice,
    (step as unknown as { structure: boolean }).structure,
  )

  // We didn't apply the original step in its original place. We adjust the map accordingly.
  const invertStep = originalStep.invert(tr.docs[originalStepIndex]).map(map)
  map.appendMap(invertStep.getMap())
  if (newStep) {
    const trTemp = state.apply(newTr).tr
    if (trTemp.maybeStep(newStep).failed) {
      return
    }
    const mappedNewStepTo = newStep.getMap().map(newStep.to)

    markInsertion(
      trTemp,
      newStep.from,
      mappedNewStepTo,
      user,
      date,
      group,
      viewId,
    )
    // We condense it down to a single replace step.
    const condensedStep = new ReplaceStep(
      newStep.from,
      newStep.to,
      trTemp.doc.slice(newStep.from, mappedNewStepTo),
    )

    newTr.step(condensedStep)
    undeleteOwnBlocks(newTr, newStep.from, user)
    const mirrorIndex = map.maps.length - 1
    map.appendMap(condensedStep.getMap(), mirrorIndex)
    if (!newTr.selection.eq(trTemp.selection)) {
      newTr.setSelection(trTemp.selection)
    }
  }
  if (step.from !== step.to) {
    map.appendMap(
      markDeletion(
        newTr,
        step.from,
        step.to,
        user,
        date,
        group,
        viewId,
      ) as unknown as StepMap,
    )
  }
}

const unwrapsWhole = (doc: Node, step: ReplaceAroundStep): boolean => {
  if (step.slice.size) return false
  const wrapper = doc.nodeAt(step.from)

  return (
    !!wrapper?.attrs.track &&
    !wrapper.isTextblock &&
    step.gapFrom === step.from + 1 &&
    step.gapTo === step.to - 1 &&
    step.to === step.from + wrapper.nodeSize
  )
}

const trackReplaceAroundStep = (
  { tr, newTr, map, doc, user, date, group, viewId }: StepContext,
  step: ReplaceAroundStep,
  originalStep: Step,
  originalStepIndex: number,
): void => {
  if (step.from === step.gapFrom && step.to === step.gapTo) {
    // wrapped in something
    newTr.step(step)
    const from = step.getMap().map(step.from, -1)
    const to = step.getMap().map(step.gapFrom)
    markInsertion(newTr, from, to, user, date, group, viewId)
  } else if (unwrapsWhole(doc, step)) {
    const wrapper = doc.nodeAt(step.from)
    const track: Attrs[] = wrapper.attrs.track
    const ownInsertion = track.some(
      entry =>
        entry.type === 'insertion' &&
        String(entry.user) === String(user.userId),
    )

    if (ownInsertion) {
      newTr.step(step)
      return
    }

    const invertStep = originalStep.invert(tr.docs[originalStepIndex]).map(map)
    map.appendMap(invertStep.getMap())

    if (!track.some(entry => entry.type === 'deletion'))
      setBlockTrack(
        newTr,
        step.from,
        wrapper,
        [
          ...track,
          trackEntry('deletion', user, date, {
            group,
            viewid: viewId,
            unwrap: true,
          }),
        ],
        group,
        viewId,
      )
  } else if (!step.slice.size || step.slice.content.childCount === 2) {
    const invertStep = originalStep.invert(tr.docs[originalStepIndex]).map(map)
    // unwrapped from something
    map.appendMap(invertStep.getMap())
    map.appendMap(
      markDeletion(
        newTr,
        step.from,
        step.gapFrom,
        user,
        date,
        group,
      ) as unknown as StepMap,
    )
  } else if (
    step.slice.size === 2 &&
    step.gapFrom - step.from === 1 &&
    step.to - step.gapTo === 1
  ) {
    // Replaced one wrapping with another
    newTr.step(step)
    const oldNode = doc.nodeAt(step.from)
    if (oldNode.attrs.track) {
      markWrapping(
        newTr,
        step.from,
        oldNode,
        step.slice.content.firstChild,
        user,
        date,
        group,
        viewId,
      )
    }
  } else {
    newTr.step(step)
    const ranges = [
      {
        from: step.getMap().map(step.from, -1),
        to: step.getMap().map(step.gapFrom),
      },
      {
        from: step.getMap().map(step.gapTo, -1),
        to: step.getMap().map(step.to),
      },
    ]
    ranges.forEach(range =>
      doc.nodesBetween(range.from, range.to, (node, pos) => {
        if (pos < range.from) {
          return true
        }
        markInsertion(newTr, range.from, range.to, user, date, group, viewId)
        return undefined
      }),
    )
  }
}

type FormatSide = 'before' | 'after'

const trackMarkStep = (
  { state, newTr, doc, user, date, group, viewId }: StepContext,
  step: AddMarkStep | RemoveMarkStep,
): void => {
  const adding = step instanceof AddMarkStep
  const name = step.mark.type.name
  const [reverts, records]: FormatSide[] = adding
    ? ['before', 'after']
    : ['after', 'before']
  const stepId = uuid()

  doc.nodesBetween(step.from, step.to, (node, pos) => {
    if (!node.isInline) {
      return true
    }
    if (node.marks.find(mark => mark.type.name === 'deletion')) {
      return false
    }

    const from = Math.max(step.from, pos)
    const to = Math.min(step.to, pos + node.nodeSize)
    const had = node.marks.some(mark => mark.type === step.mark.type)

    if (adding) newTr.addMark(from, to, step.mark)
    else newTr.removeMark(from, to, step.mark)

    const tracked = adding
      ? !['comment', 'deletion'].includes(name) && !had
      : ['em', 'strong', 'underline'].includes(name) && had

    if (!tracked) return undefined

    const formatChange = node.marks.find(
      mark => mark.type.name === 'format_change',
    )
    const changes: Record<FormatSide, string[]> = {
      before: formatChange?.attrs.before ?? [],
      after: formatChange?.attrs.after ?? [],
    }

    if (changes[reverts].includes(name)) {
      changes[reverts] = changes[reverts].filter(other => other !== name)
    } else {
      changes[records] = changes[records].concat(name)
    }

    newTr.removeMark(from, to, state.schema.marks.format_change)

    if (changes.before.length || changes.after.length)
      newTr.addMark(
        from,
        to,
        state.schema.marks.format_change.create({
          id: formatChange?.attrs.id || stepId,
          user: user.userId,
          username: user.username,
          date,
          ...changes,
          group,
          viewid: adding ? viewId : undefined,
        }),
      )

    return undefined
  })
}

const untrackedMeta = [
  'inputType',
  'uiEvent',
  'paste',
  'pointer',
  'tableMenu$',
  'composition',
]

const metaOf = (tr: Transaction): Record<string, unknown> =>
  (tr as unknown as { meta: Record<string, unknown> }).meta

const removesTable = (tr: Transaction): boolean =>
  tr.steps.some((step, index) => {
    if (!(step instanceof ReplaceStep)) return false
    let found = false

    tr.docs[index].nodesBetween(step.from, step.to, (node, pos) => {
      if (
        node.type.spec.tableRole === 'wrapper' &&
        step.from <= pos &&
        pos + node.nodeSize <= step.to
      )
        found = true

      return !found && !node.isTextblock
    })

    return found
  })

const trackedTransaction = (
  tr: Transaction,
  state: EditorState,
  user: TrackingUser,
  group = 'main',
  viewId = 'main',
): Transaction => {
  // Don't track table operations
  if (!tr.selectionSet && !removesTable(tr)) {
    const $pos = state.selection.$anchor
    for (let { depth } = $pos; depth > 0; depth -= 1) {
      const node = $pos.node(depth)
      if (node.type.spec.tableRole === 'table') {
        return tr
      }
    }
  }

  const meta = metaOf(tr)

  if (
    !tr.steps.length ||
    (meta && !Object.keys(meta).every(key => untrackedMeta.includes(key))) ||
    isHistoryTransaction(tr)
  ) {
    return tr
  }

  const newTr = state.tr
  const map = new Mapping()
  const date = Math.floor(Date.now())

  tr.steps.forEach((originalStep, originalStepIndex) => {
    const step = originalStep.map(map)
    if (!step) return
    const context: StepContext = {
      state,
      tr,
      newTr,
      map,
      doc: newTr.doc,
      user,
      date,
      group,
      viewId,
    }

    if (step.constructor === ReplaceStep) {
      trackReplaceStep(
        context,
        step as ReplaceStep,
        originalStep,
        originalStepIndex,
      )
    } else if (step.constructor === ReplaceAroundStep) {
      trackReplaceAroundStep(
        context,
        step as ReplaceAroundStep,
        originalStep,
        originalStepIndex,
      )
    } else if (
      step.constructor === AddMarkStep ||
      step.constructor === RemoveMarkStep
    ) {
      trackMarkStep(context, step as AddMarkStep | RemoveMarkStep)
    }
  })

  Object.entries(meta ?? {}).forEach(([key, value]) =>
    newTr.setMeta(key, value),
  )

  if (tr.selectionSet) {
    const deletionEnd = lastMarkEndInSelection(
      state,
      state.schema.marks.deletion,
    )

    const deletedRange =
      !state.selection.empty &&
      tr.selection.empty &&
      tr.selection.from === state.selection.from

    if (
      tr.selection instanceof TextSelection &&
      (tr.selection.from < state.selection.from || deletedRange)
    ) {
      const caretPos = map.map(tr.selection.from, -1)
      newTr.setSelection(new TextSelection(newTr.doc.resolve(caretPos)))
    } else if (
      tr.selection.from > state.selection.from &&
      deletionEnd !== undefined
    ) {
      const caretPos = map.map(deletionEnd + 1, 1)
      newTr.setSelection(new TextSelection(newTr.doc.resolve(caretPos)))
    } else {
      newTr.setSelection(tr.selection.map(newTr.doc, map))
    }
  } else if (
    state.selection.from - tr.selection.from > 1 &&
    tr.selection.$head.depth > 1 &&
    tr.steps.every(
      step =>
        step instanceof ReplaceStep &&
        !step.slice.size &&
        (step as unknown as { structure: boolean }).structure,
    )
  ) {
    const caretPos = map.map(tr.selection.from - 2, -1)
    newTr.setSelection(new TextSelection(newTr.doc.resolve(caretPos)))
  } else {
    if (state.selection.from === state.selection.to) {
      const caretPos = map.map(tr.selection.from, -1)
      newTr.setSelection(new TextSelection(newTr.doc.resolve(caretPos)))
    }
    const slice = map.slice(newTr.selection.from, newTr.selection.to)
    map.appendMap(slice as unknown as StepMap)
  }

  if (tr.storedMarksSet) newTr.setStoredMarks(tr.storedMarks)

  if (tr.scrolledIntoView) newTr.scrollIntoView()

  return newTr
}

type TrackPluginState = {
  decos: DecorationSet
}

const trackKey = new PluginKey<TrackPluginState>('track')

/**
 * Labels every tracked block with what happened to it, except blocks inside
 * another tracked block (eg. the items of an inserted list).
 */
const blockLabels = (doc: Node): DecorationSet => {
  const decorations: Decoration[] = []

  doc.descendants((node, pos) => {
    const track = blockTrackOf(node)
    if (!track) return true

    decorations.push(
      Decoration.node(pos, pos + node.nodeSize, {
        'data-track-label': blockChangeLabel(track, node),
      }),
    )

    return false
  })

  return DecorationSet.create(doc, decorations)
}

const blockLabelsKey = new PluginKey<DecorationSet>('trackBlockLabels')

const blockLabelsPlugin = (): Plugin<DecorationSet> =>
  new Plugin<DecorationSet>({
    key: blockLabelsKey,
    state: {
      init: (_, state): DecorationSet => blockLabels(state.doc),
      apply: (tr, previous): DecorationSet =>
        tr.docChanged ? blockLabels(tr.doc) : previous,
    },
    props: {
      decorations: (state): DecorationSet | null =>
        changesHidden(state) ? null : blockLabelsKey.getState(state),
      attributes: (state): Record<string, string> =>
        changesHidden(state) ? { class: 'track-changes-hidden' } : {},
    },
  })

/** Selected block changes look like selected inline changes of the same type */
const selectedClass: Record<ChangeType, string> = {
  insertion: 'selected-insertion',
  deletion: 'selected-deletion',
  block_change: 'selected-block-change',
  format_change: 'selected-format-change',
}

const selectedDecoration = (change: TrackedChange): Decoration => {
  const attrs = { class: selectedClass[change.type] }

  return change.block
    ? Decoration.node(change.from, change.to, attrs)
    : Decoration.inline(change.from, change.to, attrs)
}

const selectedChanges = (state: EditorState): TrackedChange[] => {
  const { empty, from, to } = state.selection
  if (empty) return [changeAt(state)].filter(Boolean)

  return findTrackedChanges(state.doc).filter(
    change => change.from < to && change.to > from,
  )
}

const trackChangePlugin = (): Plugin<TrackPluginState> =>
  new Plugin<TrackPluginState>({
    key: trackKey,
    state: {
      init: (): TrackPluginState => ({ decos: DecorationSet.empty }),
      apply(tr, prev, oldState, state): TrackPluginState {
        if (!tr.selectionSet && !tr.docChanged) return prev

        return {
          decos: DecorationSet.create(
            state.doc,
            selectedChanges(state).map(selectedDecoration),
          ),
        }
      },
    },
    props: {
      decorations(state): DecorationSet | null {
        return changesHidden(state) ? null : trackKey.getState(state).decos
      },
      handleDOMEvents: {
        compositionstart: (view): boolean => {
          const selection = (view.root as Document).getSelection()

          if (
            !selection?.rangeCount ||
            selection.isCollapsed ||
            !view.dom.contains(selection.anchorNode) ||
            !view.dom.contains(selection.focusNode)
          )
            return false

          const anchor = view.posAtDOM(
            selection.anchorNode,
            selection.anchorOffset,
          )

          const head = view.posAtDOM(selection.focusNode, selection.focusOffset)
          const { tr } = view.state

          view.dispatch(
            tr
              .setSelection(TextSelection.create(tr.doc, anchor, head))
              .deleteSelection(),
          )

          return false
        },
      },
    },
  })

type HideShowState = { hidden: boolean; decorations: DecorationSet }

type Visibility = { hidden: boolean }

const hideShowKey = new PluginKey<HideShowState>('hideShowPlugin')

export const changesHidden = (state: EditorState): boolean =>
  !!hideShowKey.getState(state)?.hidden

const hiddenClass: Partial<Record<ChangeType, string>> = {
  insertion: 'show-insertion',
  deletion: 'hide-deletion',
}

const hiddenChanges = (state: EditorState): DecorationSet =>
  DecorationSet.create(
    state.doc,
    findTrackedChanges(state.doc)
      .filter(change => hiddenClass[change.type] && !change.unwrap)
      .map(change =>
        Decoration.inline(change.from, change.to, {
          class: hiddenClass[change.type],
        }),
      ),
  )

const hideShowState = (hidden: boolean, state: EditorState): HideShowState => ({
  hidden,
  decorations: hidden ? hiddenChanges(state) : DecorationSet.empty,
})

const hideShowPlugin = (visibility: Visibility): Plugin<HideShowState> =>
  new Plugin<HideShowState>({
    key: hideShowKey,
    state: {
      init: (_, state): HideShowState =>
        hideShowState(visibility.hidden, state),
      apply(tr, prev, _, state): HideShowState {
        const meta = tr.getMeta(hideShowKey) as Visibility | undefined
        if (meta) visibility.hidden = meta.hidden
        if (visibility.hidden === prev.hidden && !tr.docChanged) return prev
        return hideShowState(visibility.hidden, state)
      },
    },
    props: {
      decorations: (state): DecorationSet | undefined =>
        hideShowKey.getState(state)?.decorations,
    },
  })

const configKey = new PluginKey<TrackChangesConfig>('trackChangesConfig')

const configPlugin = (
  initialConfig: TrackChangesConfig,
): Plugin<TrackChangesConfig> =>
  new Plugin<TrackChangesConfig>({
    key: configKey,
    state: {
      init: (): TrackChangesConfig => initialConfig,
      apply: (tr, config): TrackChangesConfig =>
        tr.getMeta(configKey) ?? config,
    },
  })

export const setTrackChangesConfig =
  (config: TrackChangesConfig): Command =>
  (state, dispatch) => {
    dispatch?.(
      state.tr.setMeta(configKey, config).setMeta('addToHistory', false),
    )
    return true
  }

const blockLevelToDOM = (attrs: Attrs): Attrs =>
  attrs.track && attrs.track.length
    ? {
        'data-id': attrs.id,
        class: attrs.class,
        'data-track': JSON.stringify(attrs.track),
        'data-group': attrs.group,
        'data-viewid': attrs.viewid,
      }
    : { class: attrs.class }

/**
 * Replaces the engine's paragraph, so paragraphs can store block-level
 * tracked changes.
 */
const trackedParagraph: NodeSpec = {
  group: 'block',
  content: 'inline*',
  attrs: {
    id: { default: '' },
    class: { default: 'paragraph' },
    track: { default: [] },
    group: { default: '' },
    viewid: { default: '' },
  },
  parseDOM: [
    {
      tag: 'p.paragraph',
      getAttrs: (dom: HTMLElement) => ({
        id: dom.dataset.id,
        class: dom.getAttribute('class'),
        track: parseTracks(dom.dataset.track),
        group: dom.dataset.group,
        viewid: dom.dataset.viewid,
      }),
    },
  ],
  toDOM: node => ['p', blockLevelToDOM(node.attrs), 0],
}

const selectedIn = keyframes`
  from {
    background-color: transparent;
  }
`

const styles = css`
  /* stylelint-disable selector-type-no-unknown, color-function-notation */
  :where(&) span.deletion {
    color: ${th('colorError')};
    text-decoration: line-through;
  }

  :where(&) span.deletion footnote {
    background: ${th('colorError')};
  }

  :where(&) span.insertion {
    color: ${th('colorSuccess')};
    text-decoration: underline;
  }

  :where(&) span.insertion footnote {
    background: ${th('colorSuccess')};
  }

  :where(&)
    :is(
      .selected-insertion,
      .selected-deletion,
      .selected-format-change,
      .selected-block-change
    ) {
    animation: ${selectedIn} 0.15s ease;
  }

  :where(&) .selected-insertion {
    background-color: ${th('colorSuccessLight')};
  }

  :where(&) .selected-deletion {
    background-color: color-mix(in srgb, ${th('colorError')} 12%, transparent);
  }

  :where(&) .selected-format-change,
  :where(&) .selected-block-change {
    background-color: ${th('colorWarningLight')};
  }

  :where(&) .format-change {
    border-bottom: 2px solid ${th('colorWarning')};
  }

  :where(&) [data-track] {
    position: relative;
  }

  :where(&) :is(p, h1, h2, h3, h4, h5, h6)[data-track] {
    padding-left: ${grid(2)};
  }

  /* Block changes: inserted, deleted, or changed (eg. paragraph to heading) */
  :where(&) [data-track]::before {
    border-left: 3px solid ${th('colorWarning')};
    content: '';
    height: 100%;
    left: 0;
    position: absolute;
    top: 0;
  }

  :where(&) [data-track*='"type":"insertion"']::before {
    border-color: ${th('colorSuccess')};
  }

  :where(&) [data-track*='"type":"deletion"']::before {
    border-color: ${th('colorError')};
  }

  :where(&)
    [data-track*='"type":"insertion"']
    [data-track*='"type":"insertion"']::before,
  :where(&)
    [data-track*='"type":"deletion"']
    [data-track*='"type":"deletion"']::before {
    display: none;
  }

  /* With changes hidden, insertions read as plain text */
  :where(&) span.insertion:has(> .show-insertion) {
    text-decoration: none;
  }

  /* Shown above the content of tracked blocks, in room made for it */
  :where(&) [data-track-label] {
    padding-top: calc(${th('fontSizeBaseSmaller')} * 0.9 * 1.5);
  }

  :where(&) [data-track-label]::after {
    color: ${th('colorTextPlaceholder')};
    content: attr(data-track-label);
    font-family: ${th('fontInterface')};
    font-size: calc(${th('fontSizeBaseSmaller')} * 0.9);
    font-style: normal;
    font-weight: 500;
    left: 0;
    letter-spacing: 0.04em;
    line-height: 1.5;
    pointer-events: none;
    position: absolute;
    text-decoration: none;
    text-transform: uppercase;
    top: 0;
    white-space: nowrap;
  }

  :where(&) :is(p, h1, h2, h3, h4, h5, h6)[data-track-label]::after {
    left: ${grid(2)};
  }

  /* Lists indent their items by 30px (see the lists feature) */
  :where(&) :is(ul, ol)[data-track-label]::after {
    left: 30px;
  }

  :where(&) :is(figure, .table-wrapper)[data-track-label] {
    padding-top: calc(${th('fontSizeBaseSmaller')} * 0.9 * 1.5 + ${grid(2)});
  }

  :where(&) :is(figure, .table-wrapper)[data-track-label]::after {
    left: ${grid(4)};
    top: ${grid(1)};
  }

  :where(&) .insertion .show-insertion {
    color: ${th('colorText')};
  }

  :where(&) .deletion .hide-deletion {
    display: none;
  }

  /* With changes hidden, tracked blocks look like any other block */
  :where(&.track-changes-hidden) [data-track]::before {
    display: none;
  }

  :where(&.track-changes-hidden) .format-change {
    border-bottom: none;
  }

  :where(&.track-changes-hidden) :is(p, h1, h2, h3, h4, h5, h6)[data-track] {
    padding-left: 0;
  }

  :where(&) li[data-track]::before {
    left: -30px;
  }
`

const everyone: TrackPermissions = {
  own: { accept: true, reject: true },
  others: { accept: true, reject: true },
}

const reviewerOf = (
  state: EditorState,
): { user: TrackingUser; permissions: TrackPermissions } => {
  const config = configKey.getState(state)

  return {
    user: config?.user ?? { userId: '', username: '' },
    permissions: config?.permissions ?? everyone,
  }
}

const atCursor =
  (action: typeof acceptChange, ranged: typeof acceptRange): Command =>
  (state, dispatch, view) => {
    if (view && !view.editable) return false
    const { user, permissions } = reviewerOf(state)
    const { from, to, empty } = state.selection

    if (!empty) return ranged(from, to, user, permissions)(state, dispatch)

    const change = changeAt(state)
    return change ? action(change, user, permissions)(state, dispatch) : false
  }

export const acceptAtCursor = atCursor(acceptChange, acceptRange)

export const rejectAtCursor = atCursor(rejectChange, rejectRange)

const skipDeletedBlocks: Command = (state, dispatch) => {
  if (!configKey.getState(state)?.enabled) return false
  const { $cursor } = state.selection as TextSelection
  if (!$cursor || $cursor.parentOffset > 0) return false

  const parent = $cursor.node(-1)
  let index = $cursor.index(-1)
  let pos = $cursor.before()

  while (index > 0 && trackOf(parent.child(index - 1), 'deletion')) {
    index -= 1
    pos -= parent.child(index).nodeSize
  }

  if (pos === $cursor.before()) return false
  const target = Selection.findFrom(state.doc.resolve(pos), -1, true)
  if (!target) return false
  if (dispatch) dispatch(state.tr.setSelection(target).scrollIntoView())
  return true
}

const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const shortcutLabel = (key: string): string =>
  isMac ? `⌥⌘${key.toUpperCase()}` : `Ctrl+Alt+${key.toUpperCase()}`

const cardFocus = overlayFocus('trackChangeCard', 'track-change-card')

const isTableMenuOpen = (state: EditorState): boolean =>
  !!state.plugins
    .find(plugin =>
      (plugin as unknown as { key: string }).key.startsWith('tableMenu$'),
    )
    ?.getState(state)

const formatDate = (date: number): string =>
  new Date(date).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

const Card = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  max-width: ${grid(80)};
  min-width: ${grid(50)};
`

const CardTitle = styled.div`
  font-weight: 500;
`

const CardMeta = styled.div`
  color: ${th('colorTextPlaceholder')};
  font-size: ${th('fontSizeBaseSmaller')};
`

const CardActions = styled(ButtonGroup)`
  margin-top: ${grid(1)};
`

const TrackChangeCard = (): ReactNode => {
  const { view, state } = useWax()

  if (
    !view ||
    changesHidden(state) ||
    !state.selection.empty ||
    !cardFocus.isReady(state) ||
    isTableMenuOpen(state)
  )
    return null

  const change = changeAt(state)
  if (!change) return null

  const run = (command: Command): void => {
    command(view.state, view.dispatch, view)
    view.focus()
  }

  return (
    <Overlay
      className="track-change-card"
      from={change.block ? change.from : change.to}
      label="Tracked change"
      placement={['bottomLeft', 'topLeft']}
      to={change.to}
    >
      <Card>
        <CardTitle>{change.label}</CardTitle>
        <CardMeta>
          {change.username || 'Unknown'}
          {change.date ? ` · ${formatDate(change.date)}` : ''}
        </CardMeta>
        {view.editable ? (
          <CardActions justify="right">
            <Button
              color="danger"
              danger
              icon={<Close />}
              onClick={(): void => run(rejectAtCursor)}
              onMouseDown={(event): void => event.preventDefault()}
              size="small"
              title={`Reject (${shortcutLabel('x')})`}
              variant="text"
            >
              Reject
            </Button>
            <Button
              color="primary"
              icon={<Check />}
              onClick={(): void => run(acceptAtCursor)}
              onMouseDown={(event): void => event.preventDefault()}
              size="small"
              title={`Accept (${shortcutLabel('a')})`}
              variant="text"
            >
              Accept
            </Button>
          </CardActions>
        ) : null}
      </Card>
    </Overlay>
  )
}

const selectionActions: SelectionAction[] = [
  {
    label: 'Reject all changes',
    icon: <Close />,
    title: `Reject all changes in selection (${shortcutLabel('x')})`,
    color: 'danger',
    run: rejectAtCursor,
  },
  {
    label: 'Accept all changes',
    icon: <Check />,
    title: `Accept all changes in selection (${shortcutLabel('a')})`,
    run: acceptAtCursor,
  },
]

const trackChanges = (
  config: TrackChangesConfig = { enabled: false },
): WaxFeature => {
  const visibility: Visibility = { hidden: false }

  return {
    name: 'trackChanges',
    styles,
    nodes: { paragraph: trackedParagraph },
    marks: {
      format_change: formatChangeSpec,
      insertion: insertionSpec,
      deletion: deletionSpec,
    },
    overlay: TrackChangeCard,
    selectionActions,
    shortcuts: {
      'Mod-Alt-a': acceptAtCursor,
      'Mod-Alt-x': rejectAtCursor,
      Backspace: skipDeletedBlocks,
    },
    plugins: () => ({
      trackChangeCard: cardFocus.plugin(),
      trackChangePlugin: trackChangePlugin(),
      hideShowPlugin: hideShowPlugin(visibility),
      trackBlockLabels: blockLabelsPlugin(),
      trackChangesConfigPlugin: configPlugin(config),
    }),
    transformTransaction: (tr, state, main): Transaction => {
      if (tr.getMeta(configKey)) return tr
      const { enabled, user } = configKey.getState(main) ?? { enabled: false }
      return enabled && user ? trackedTransaction(tr, state, user) : tr
    },
    sync: setTrackChangesConfig(config),
  }
}

export default trackChanges
