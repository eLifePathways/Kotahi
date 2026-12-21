import type { MarkSpec } from 'prosemirror-model'
import { css } from 'styled-components'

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

const styles = css`
  .small-caps {
    font-variant: small-caps;
  }
`

const smallCaps: WaxFeature = {
  name: 'smallCaps',
  marks: { smallcaps: smallcapsMark },
  styles,
}

export default smallCaps
