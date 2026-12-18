import { splitBlockAs } from 'prosemirror-commands'
import type { NodeSpec } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'

import {
  parseTrackedBlock,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import type { WaxFeature } from '../editor'

const titleNode = (tracked: boolean): NodeSpec => ({
  attrs: tracked ? trackedBlockAttrs : {},
  content: 'inline*',
  group: 'block',
  parseDOM: [
    { tag: 'h1', ...(tracked ? { getAttrs: parseTrackedBlock } : {}) },
  ],
  toDOM: node => ['h1', trackedBlockDOM(node.attrs), 0],
})

const findTitle = (state: EditorState): string | null => {
  let title: string | null = null

  state.doc.descendants(node => {
    if (title === null && node.type === state.schema.nodes.title)
      title = node.textContent

    return title === null
  })

  return title
}

export const canSetTitle = (state: EditorState): boolean => {
  const { $from, $to } = state.selection
  return $from.parent === $to.parent && findTitle(state) === null
}

/**
 * There can only be one title in the document, which complicates pressing
 * enter, as it would split it into two h1 tags under normal circumstances.
 *
 * How this behaves:
 * - if at the beginning or the end of a title, enter behaves normally
 * - if the user presses enter in the middle of a title, the right part becomes
 *   a paragraph under the title
 * - if a selection runs from a paragraph and into the middle of a title, on
 *   enter, the right part remains a title
 * - if a selection runs from the title and into a paragraph, the title left is
 *   on the left side so it remains
 */
const titleEnter: Command = (state, dispatch) => {
  const { $from, $to } = state.selection
  const { paragraph, title } = state.schema.nodes

  if ($from.parent.type === title)
    return splitBlockAs((_node, _atEnd, $pos) =>
      $pos.parentOffset === 0 ? null : { type: paragraph },
    )(state, dispatch)

  if ($to.parent.type === title)
    return splitBlockAs((_node, atEnd) =>
      atEnd ? null : { type: title, attrs: $to.parent.attrs },
    )(state, dispatch)

  return false
}

const title: WaxFeature = {
  name: 'title',
  nodes: ({ tracked }) => ({ title: titleNode(tracked) }),
  shortcuts: { Enter: titleEnter },
}

export default title
