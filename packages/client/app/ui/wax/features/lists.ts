import {
  liftListItem,
  sinkListItem,
  splitListItem,
  wrapInList,
} from 'prosemirror-schema-list'
import type { DOMOutputSpec, NodeSpec, NodeType } from 'prosemirror-model'
import type { Command } from 'prosemirror-state'
import { css } from 'styled-components'

import {
  parseTrackedBlock,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import type { WaxFeature } from '../editor'

const listItemNode = (tracked: boolean): NodeSpec => ({
  content: 'paragraph block*',
  attrs: {
    ...(tracked ? trackedBlockAttrs : {}),
    listnumber: { default: '' },
  },
  parseDOM: [
    {
      tag: 'li',
      getAttrs: (dom: HTMLElement) => ({
        ...(tracked ? parseTrackedBlock(dom) : {}),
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
})

const bulletListNode = (tracked: boolean): NodeSpec => ({
  group: 'block',
  content: 'list_item+',
  ...(tracked ? { attrs: trackedBlockAttrs } : {}),
  parseDOM: [
    { tag: 'ul', ...(tracked ? { getAttrs: parseTrackedBlock } : {}) },
  ],
  toDOM: node => ['ul', trackedBlockDOM(node.attrs), 0],
})

const orderedListNode = (tracked: boolean): NodeSpec => ({
  group: 'block',
  content: 'list_item+',
  attrs: {
    order: { default: 1 },
    ...(tracked
      ? {
          track: { default: [] },
          id: { default: '' },
          group: { default: '' },
          viewid: { default: '' },
        }
      : {}),
  },
  parseDOM: [
    {
      tag: 'ol',
      getAttrs: (dom: HTMLElement) => ({
        ...(tracked ? parseTrackedBlock(dom) : {}),
        order: dom.hasAttribute('start') ? +dom.getAttribute('start') : 1,
      }),
    },
  ],
  toDOM: (node): DOMOutputSpec => {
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
})

const toggleList =
  (listType: NodeType): Command =>
  (state, dispatch) => {
    const { $from } = state.selection
    const { list_item: listItem } = state.schema.nodes

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth)

      if (node.type === listType) return liftListItem(listItem)(state, dispatch)

      if (node.type.compatibleContent(listType)) {
        const attrs = Object.fromEntries(
          Object.keys(listType.spec.attrs ?? {})
            .filter(key => key in node.attrs)
            .map(key => [key, node.attrs[key]]),
        )

        dispatch?.(state.tr.setNodeMarkup($from.before(depth), listType, attrs))
        return true
      }
    }

    return wrapInList(listType)(state, dispatch)
  }

export const toggleBulletList: Command = (state, dispatch) =>
  toggleList(state.schema.nodes.bulletlist)(state, dispatch)

export const toggleOrderedList: Command = (state, dispatch) =>
  toggleList(state.schema.nodes.orderedlist)(state, dispatch)

export const outdentListItem: Command = (state, dispatch) =>
  liftListItem(state.schema.nodes.list_item)(state, dispatch)

export const indentListItem: Command = (state, dispatch) =>
  sinkListItem(state.schema.nodes.list_item)(state, dispatch)

const styles = css`
  :where(&) ul,
  :where(&) ol {
    padding-left: 30px;
  }
`

const lists: WaxFeature = {
  name: 'lists',
  styles,
  nodes: ({ tracked }) => ({
    list_item: listItemNode(tracked),
    bulletlist: bulletListNode(tracked),
    orderedlist: orderedListNode(tracked),
  }),
  shortcuts: {
    Enter: (state, dispatch) =>
      splitListItem(state.schema.nodes.list_item)(state, dispatch),
    'Shift-Ctrl-7': toggleOrderedList,
    'Shift-Ctrl-8': toggleBulletList,
    'Mod-[': outdentListItem,
    'Mod-]': indentListItem,
  },
}

export default lists
