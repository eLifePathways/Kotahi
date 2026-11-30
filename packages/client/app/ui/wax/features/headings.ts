import type { NodeSpec } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'

import {
  parseTrackedBlock,
  setBlockType,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import type { WaxFeature } from '../editor'

export type HeadingLevel = 2 | 3 | 4 | 5 | 6

const headingNode = (level: HeadingLevel, tracked: boolean): NodeSpec => ({
  ...(tracked ? { attrs: trackedBlockAttrs } : {}),
  content: 'inline*',
  group: 'block',
  parseDOM: [
    { tag: `h${level}`, ...(tracked ? { getAttrs: parseTrackedBlock } : {}) },
  ],
  toDOM: node => [`h${level}`, trackedBlockDOM(node.attrs), 0],
})

const nodeName = (level: HeadingLevel): string => `heading${level}`

export const setHeading =
  (level: HeadingLevel): Command =>
  (state, dispatch) =>
    setBlockType(state.schema.nodes[nodeName(level)])(state, dispatch)

export const canSetHeading =
  (level: HeadingLevel) =>
  (state: EditorState): boolean =>
    setBlockType(state.schema.nodes[nodeName(level)])(state)

export const isHeadingActive =
  (level: HeadingLevel) =>
  (state: EditorState): boolean => {
    const { from, to } = state.selection
    let active = false

    state.doc.nodesBetween(from, to, node => {
      if (node.type.name === nodeName(level)) active = true
    })

    return active
  }

const headings = ({ tracked = false } = {}): WaxFeature => ({
  name: 'headings',
  nodes: {
    heading2: headingNode(2, tracked),
    heading3: headingNode(3, tracked),
    heading4: headingNode(4, tracked),
    heading5: headingNode(5, tracked),
    heading6: headingNode(6, tracked),
  },
})

export default headings
