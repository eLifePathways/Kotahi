import type { NodeSpec } from 'prosemirror-model'
import { css } from 'styled-components'
import { th, grid } from '@coko/client'

import type { WaxFeature } from '../editor'

const blockQuoteNode: NodeSpec = {
  content: 'block+',
  group: 'block',
  defining: true,
  parseDOM: [{ tag: 'blockquote' }],
  toDOM() {
    return ['blockquote', 0]
  },
}

const styles = css`
  :where(&) blockquote {
    border-left: 4px solid ${th('colorBorder')};
    margin: ${grid(2)} 0;
    padding-left: ${grid(3)};
  }
`

const blockQuote: WaxFeature = {
  name: 'blockQuote',
  styles,
  nodes: { blockquote: blockQuoteNode },
}

export default blockQuote
