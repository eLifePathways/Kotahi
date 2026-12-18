import { toggleMark } from 'prosemirror-commands'
import type { MarkSpec } from 'prosemirror-model'

import type { WaxFeature } from '../editor'

const underlineMark: MarkSpec = {
  parseDOM: [{ tag: 'u' }],
  toDOM: () => ['u'],
}

const underline: WaxFeature = {
  name: 'underline',
  marks: { underline: underlineMark },
  shortcuts: schema => ({
    'Mod-u': toggleMark(schema.marks.underline, null, {
      removeWhenPresent: false,
    }),
  }),
}

export default underline
