import { toggleMark } from 'prosemirror-commands'
import type { MarkSpec } from 'prosemirror-model'

import type { WaxFeature } from '../editor'

const codeMark: MarkSpec = {
  parseDOM: [{ tag: 'code' }],
  toDOM: () => ['code', 0],
}

const code: WaxFeature = {
  name: 'code',
  marks: { code: codeMark },
  shortcuts: schema => ({
    'Mod-`': toggleMark(schema.marks.code, null, {
      removeWhenPresent: false,
    }),
  }),
}

export default code
