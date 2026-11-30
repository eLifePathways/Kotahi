import { joinUp as pmJoinUp, lift as pmLift } from 'prosemirror-commands'
import {
  liftListItem,
  sinkListItem,
  splitListItem,
  wrapInList,
} from 'prosemirror-schema-list'
import type { NodeSpec } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'

import {
  blockActive,
  parseTrackedBlock,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import type { WaxFeature } from '../editor'

const listItemNode: NodeSpec = {
  content: 'paragraph block*',
  attrs: {
    ...trackedBlockAttrs,
    listnumber: { default: '' },
  },
  parseDOM: [
    {
      tag: 'li',
      getAttrs: (dom: HTMLElement) => ({
        ...parseTrackedBlock(dom),
        listnumber: dom.dataset.listnumber,
      }),
    },
  ],
  toDOM: node => [
    'li',
    {
      ...trackedBlockDOM(node.attrs),
      'data-listnumber': node.attrs.listnumber,
    },
    0,
  ],
}

const bulletListNode: NodeSpec = {
  group: 'block',
  content: 'list_item+',
  attrs: trackedBlockAttrs,
  parseDOM: [{ tag: 'ul', getAttrs: parseTrackedBlock }],
  toDOM: node => ['ul', trackedBlockDOM(node.attrs), 0],
}

const orderedListNode: NodeSpec = {
  group: 'block',
  content: 'list_item+',
  attrs: {
    order: { default: 1 },
    track: { default: [] },
    id: { default: '' },
    group: { default: '' },
    viewid: { default: '' },
  },
  parseDOM: [
    {
      tag: 'ol',
      getAttrs: (dom: HTMLElement) => ({
        ...parseTrackedBlock(dom),
        order: dom.hasAttribute('start') ? +dom.getAttribute('start') : 1,
      }),
    },
  ],
  toDOM: node => {
    const { order } = node.attrs

    return [
      'ol',
      {
        ...(order !== 1 ? { start: order } : {}),
        ...trackedBlockDOM(node.attrs),
      },
      0,
    ]
  },
}

export const wrapInBulletList: Command = (state, dispatch) =>
  wrapInList(state.schema.nodes.bulletlist)(state, dispatch)

export const wrapInOrderedList: Command = (state, dispatch) =>
  wrapInList(state.schema.nodes.orderedlist)(state, dispatch)

export const canWrapInList = (state: EditorState): boolean =>
  wrapInList(state.schema.nodes.bulletlist)(state)

export const isBulletListActive = (state: EditorState): boolean =>
  blockActive(state.schema.nodes.bulletlist)(state)

export const isOrderedListActive = (state: EditorState): boolean =>
  blockActive(state.schema.nodes.orderedlist)(state)

export const isInListItem = (state: EditorState): boolean => {
  const { from, to } = state.selection
  let inside = false

  state.doc.nodesBetween(from, to, node => {
    if (node.type.name === 'list_item') inside = true
  })

  return inside
}

export const liftItem: Command = (state, dispatch) =>
  liftListItem(state.schema.nodes.list_item)(state, dispatch)

export const sinkItem: Command = (state, dispatch) =>
  sinkListItem(state.schema.nodes.list_item)(state, dispatch)

export const lift: Command = pmLift

export const joinUp: Command = pmJoinUp

const lists: WaxFeature = {
  name: 'lists',
  nodes: {
    list_item: listItemNode,
    bulletlist: bulletListNode,
    orderedlist: orderedListNode,
  },
  shortcuts: {
    Enter: (state, dispatch) =>
      splitListItem(state.schema.nodes.list_item)(state, dispatch),
    'Shift-Ctrl-8': wrapInBulletList,
    'Shift-Ctrl-9': wrapInOrderedList,
    'Mod-[': liftItem,
    'Mod-]': sinkItem,
  },
}

export default lists
