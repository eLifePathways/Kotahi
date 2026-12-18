import type { MarkSpec } from 'prosemirror-model'
import { css } from 'styled-components'

import type { WaxFeature } from '../editor'

const strikethroughMark: MarkSpec = {
  attrs: {
    class: { default: 'strikethrough' },
  },
  parseDOM: [
    {
      tag: 'span.strikethrough',
      getAttrs: (dom: HTMLElement) => ({ class: dom.getAttribute('class') }),
    },
  ],
  toDOM: mark => ['span', mark.attrs, 0],
}

const styles = css`
  :where(&) .strikethrough {
    text-decoration: line-through;
  }
`

const strikethrough: WaxFeature = {
  name: 'strikethrough',
  styles,
  marks: { strikethrough: strikethroughMark },
}

export default strikethrough
