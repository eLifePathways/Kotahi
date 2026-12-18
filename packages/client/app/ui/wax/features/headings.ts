import type { NodeSpec } from 'prosemirror-model'

import {
  parseTrackedBlock,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import type { WaxFeature } from '../editor'

// Heading level 1 is the title
type HeadingLevel = 2 | 3 | 4 | 5 | 6

const headingNode = (level: HeadingLevel, tracked: boolean): NodeSpec => ({
  ...(tracked ? { attrs: trackedBlockAttrs } : {}),
  content: 'inline*',
  group: 'block',
  parseDOM: [
    { tag: `h${level}`, ...(tracked ? { getAttrs: parseTrackedBlock } : {}) },
  ],
  toDOM: node => [`h${level}`, trackedBlockDOM(node.attrs), 0],
})

const headings: WaxFeature = {
  name: 'headings',
  nodes: ({ tracked }) => ({
    heading2: headingNode(2, tracked),
    heading3: headingNode(3, tracked),
    heading4: headingNode(4, tracked),
    heading5: headingNode(5, tracked),
    heading6: headingNode(6, tracked),
  }),
}

export default headings
