import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const smallcapsMark: MarkSpec = {
  attrs: {
    class: { default: 'small-caps' },
  },
  // inclusive: false,
  excludes: '',
  parseDOM: [
    {
      tag: 'span.small-caps',
      getAttrs: (dom: HTMLElement) => ({ class: dom.getAttribute('class') }),
    },
  ],
  toDOM: mark => ['span', mark.attrs, 0],
}

export const toggleSmallCaps = toggleMarkByName('smallcaps')

export const isSmallCapsActive = isMarkActive('smallcaps')

export const canToggleSmallCaps = hasSelection

const smallCaps: WaxFeature = {
  name: 'smallCaps',
  marks: { smallcaps: smallcapsMark },
}

export default smallCaps
