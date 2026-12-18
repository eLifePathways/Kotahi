import { toggleMark } from 'prosemirror-commands'
import type { MarkSpec } from 'prosemirror-model'

import type { WaxFeature } from '../editor'

const emphasisMark: MarkSpec = {
  parseDOM: [{ tag: 'i' }, { tag: 'em' }, { style: 'font-style=italic' }],
  toDOM: () => ['em', 0],
}

const emphasis: WaxFeature = {
  name: 'emphasis',
  marks: { em: emphasisMark },
  shortcuts: schema => ({
    'Mod-i': toggleMark(schema.marks.em, null, {
      removeWhenPresent: false,
    }),
  }),
}

export default emphasis
