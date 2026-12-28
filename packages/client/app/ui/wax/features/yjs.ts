import { yCursorPlugin, ySyncPlugin, yUndoPlugin } from 'y-prosemirror'
import type { Awareness } from 'y-protocols/awareness'
import type { XmlFragment } from 'yjs'
import { css } from 'styled-components'
import { grid, th } from '@coko/client'

import type { WaxFeature } from '../editor'

export type YjsOptions = {
  type: XmlFragment
  awareness: Awareness
}

const styles = css`
  :where(&) .ProseMirror-yjs-cursor {
    border-left: 1px solid;
    border-right: 1px solid;
    margin-left: -1px;
    margin-right: -1px;
    pointer-events: none;
    position: relative;
    word-break: normal;
  }

  :where(&) .ProseMirror-yjs-cursor > div {
    border-radius: ${th('borderRadius')} ${th('borderRadius')}
      ${th('borderRadius')} 0;
    bottom: 100%;
    color: ${th('color.white')};
    font-size: ${th('fontSizeBaseSmaller')};
    font-style: normal;
    font-weight: normal;
    left: -1px;
    line-height: normal;
    padding: 0 ${grid(0.5)};
    position: absolute;
    user-select: none;
    white-space: nowrap;
  }
`

const yjs = ({ type, awareness }: YjsOptions): WaxFeature => ({
  name: 'yjs',
  excludeFromNestedViews: true,
  styles,
  plugins: () => ({
    ySyncPlugin: ySyncPlugin(type),
    yCursorPlugin: yCursorPlugin(awareness),
    yUndoPlugin: yUndoPlugin(),
  }),
})

export default yjs
