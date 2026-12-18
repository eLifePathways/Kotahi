import type { MarkSpec } from 'prosemirror-model'

import type { WaxFeature } from '../editor'

const smallcapsMark: MarkSpec = {
  attrs: {
    class: { default: 'small-caps' },
  },
  parseDOM: [
    {
      tag: 'span.small-caps',
      getAttrs: (dom: HTMLElement) => ({ class: dom.getAttribute('class') }),
    },
  ],
  toDOM: mark => ['span', mark.attrs, 0],
}

const smallCaps: WaxFeature = {
  name: 'smallCaps',
  marks: { smallcaps: smallcapsMark },
}

export default smallCaps
