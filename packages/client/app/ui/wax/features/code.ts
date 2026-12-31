import { toggleMark } from 'prosemirror-commands'
import type { MarkSpec } from 'prosemirror-model'
import { css } from 'styled-components'

import type { WaxFeature } from '../editor'

const codeMark: MarkSpec = {
  parseDOM: [{ tag: 'code' }],
  toDOM: () => ['code', 0],
}

const styles = css`
  :where(&) code {
    font-size: 0.875em;
  }
`

const code: WaxFeature = {
  name: 'code',
  styles,
  marks: { code: codeMark },
  shortcuts: schema => ({
    'Mod-`': toggleMark(schema.marks.code, null, {
      removeWhenPresent: false,
    }),
  }),
}

export default code
