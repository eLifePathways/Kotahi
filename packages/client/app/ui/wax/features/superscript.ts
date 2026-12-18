import type { MarkSpec } from 'prosemirror-model'

import type { WaxFeature } from '../editor'

const superscriptMark: MarkSpec = {
  excludes: 'subscript',
  parseDOM: [{ tag: 'sup' }, { style: 'vertical-align=super' }],
  toDOM: () => ['sup'],
}

const superscript: WaxFeature = {
  name: 'superscript',
  marks: { superscript: superscriptMark },
}

export default superscript
