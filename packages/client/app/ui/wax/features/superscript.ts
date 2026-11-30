import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const superscriptMark: MarkSpec = {
  excludes: 'subscript',
  parseDOM: [{ tag: 'sup' }, { style: 'vertical-align=super' }],
  toDOM: () => ['sup'],
}

export const toggleSuperscript = toggleMarkByName('superscript')

export const isSuperscriptActive = isMarkActive('superscript')

export const canToggleSuperscript = hasSelection

const superscript: WaxFeature = {
  name: 'superscript',
  marks: { superscript: superscriptMark },
}

export default superscript
