import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const subscriptMark: MarkSpec = {
  excludes: 'superscript',
  parseDOM: [{ tag: 'sub' }, { style: 'vertical-align=sub' }],
  toDOM: () => ['sub'],
}

export const toggleSubscript = toggleMarkByName('subscript')

export const isSubscriptActive = isMarkActive('subscript')

export const canToggleSubscript = hasSelection

const subscript: WaxFeature = {
  name: 'subscript',
  marks: { subscript: subscriptMark },
}

export default subscript
