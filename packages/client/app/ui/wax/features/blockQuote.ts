import type { NodeSpec } from 'prosemirror-model'
import type { Command } from 'prosemirror-state'
import { wrapIn } from 'prosemirror-commands'
import { liftTarget } from 'prosemirror-transform'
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

export const toggleBlockQuote: Command = (state, dispatch) => {
  const type = state.schema.nodes.blockquote
  if (!type) return false

  const { $from, $to } = state.selection
  const range = $from.blockRange($to, node => node.type === type)
  if (!range) return wrapIn(type)(state, dispatch)

  const target = liftTarget(range)
  if (target === null) return false

  dispatch?.(state.tr.lift(range, target).scrollIntoView())
  return true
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
