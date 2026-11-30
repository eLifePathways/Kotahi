import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const underlineMark: MarkSpec = {
  excludes: '',
  parseDOM: [{ tag: 'u' }],
  toDOM: () => ['u'],
}

export const toggleUnderline = toggleMarkByName('underline')

export const isUnderlineActive = isMarkActive('underline')

export const canToggleUnderline = hasSelection

const underline: WaxFeature = {
  name: 'underline',
  marks: { underline: underlineMark },
  shortcuts: { 'Mod-u': toggleUnderline },
}

export default underline
