import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const strikethroughMark: MarkSpec = {
  attrs: {
    class: { default: 'strikethrough' },
  },
  inclusive: false,
  excludes: '',
  parseDOM: [
    {
      tag: 'span.strikethrough',
      getAttrs: (dom: HTMLElement) => ({ class: dom.getAttribute('class') }),
    },
  ],
  toDOM: mark => ['span', mark.attrs, 0],
}

export const toggleStrikethrough = toggleMarkByName('strikethrough')

export const isStrikethroughActive = isMarkActive('strikethrough')

export const canToggleStrikethrough = hasSelection

const strikethrough: WaxFeature = {
  name: 'strikethrough',
  marks: { strikethrough: strikethroughMark },
}

export default strikethrough
