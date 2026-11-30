import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const emphasisMark: MarkSpec = {
  excludes: '',
  parseDOM: [{ tag: 'i' }, { tag: 'em' }, { style: 'font-style=italic' }],
  toDOM: () => ['em', 0],
}

export const toggleEmphasis = toggleMarkByName('em')

export const isEmphasisActive = isMarkActive('em')

export const canToggleEmphasis = hasSelection

const emphasis: WaxFeature = {
  name: 'emphasis',
  marks: { em: emphasisMark },
  shortcuts: { 'Mod-i': toggleEmphasis },
}

export default emphasis
