import type { NodeSpec } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'

import {
  blockActive,
  findChildrenByType,
  parseTrackedBlock,
  setBlockType,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import type { WaxFeature } from '../editor'

const titleNode = (tracked: boolean): NodeSpec => ({
  attrs: {
    level: { default: 1 },
    ...(tracked ? trackedBlockAttrs : {}),
  },
  content: 'inline*',
  group: 'block',
  parseDOM: [
    { tag: 'h1', ...(tracked ? { getAttrs: parseTrackedBlock } : {}) },
  ],
  toDOM: node => [`h${node.attrs.level}`, trackedBlockDOM(node.attrs), 0],
})

export const findTitle = (state: EditorState): string | null => {
  const [title] = findChildrenByType(state.doc, state.schema.nodes.title, true)

  return title ? title.node.textContent : null
}

export const setTitle: Command = (state, dispatch) =>
  setBlockType(state.schema.nodes.title, { level: 1 })(state, dispatch)

export const isTitleActive = (state: EditorState): boolean =>
  blockActive(state.schema.nodes.title)(state)

export const canSetTitle = (state: EditorState): boolean => {
  const { $from, $to } = state.selection
  return $from.parent === $to.parent && findTitle(state) === null
}

const titleEnter: Command = state => {
  const { nodes } = state.schema
  const { from } = state.selection
  if (setBlockType(nodes.title)(state)) return false

  const [found, ...others] = findChildrenByType(state.doc, nodes.title, true)

  return (
    !!found &&
    others.length === 0 &&
    from > found.pos + 1 &&
    from < found.pos + found.node.nodeSize - 1
  )
}

const title = ({ tracked = false } = {}): WaxFeature => ({
  name: 'title',
  nodes: { title: titleNode(tracked) },
  shortcuts: { Enter: titleEnter },
})

export default title
