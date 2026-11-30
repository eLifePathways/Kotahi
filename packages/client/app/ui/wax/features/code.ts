import type { MarkSpec } from 'prosemirror-model'

import { hasSelection, isMarkActive, toggleMarkByName } from './helpers'
import type { WaxFeature } from '../editor'

const codeMark: MarkSpec = {
  excludes: '',
  parseDOM: [{ tag: 'code' }],
  toDOM: () => ['code', 0],
}

export const toggleCode = toggleMarkByName('code')

export const isCodeActive = isMarkActive('code')

export const canToggleCode = hasSelection

const code: WaxFeature = {
  name: 'code',
  marks: { code: codeMark },
  shortcuts: { 'Mod-`': toggleCode },
}

export default code
