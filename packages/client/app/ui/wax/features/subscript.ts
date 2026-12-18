import type { MarkSpec } from 'prosemirror-model'

import type { WaxFeature } from '../editor'

const subscriptMark: MarkSpec = {
  excludes: 'superscript',
  parseDOM: [{ tag: 'sub' }, { style: 'vertical-align=sub' }],
  toDOM: () => ['sub'],
}

const subscript: WaxFeature = {
  name: 'subscript',
  marks: { subscript: subscriptMark },
}

export default subscript
