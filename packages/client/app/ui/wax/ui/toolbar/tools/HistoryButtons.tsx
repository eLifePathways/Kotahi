import type { ReactNode } from 'react'
import { redo, undo } from 'prosemirror-history'
import { Redo, Undo } from '../../../../base/Icons'

import CommandButton from '../CommandButton'

export const UndoButton = (): ReactNode => (
  <CommandButton command={undo} icon={<Undo />} target="main" title="Undo" />
)

export const RedoButton = (): ReactNode => (
  <CommandButton command={redo} icon={<Redo />} target="main" title="Redo" />
)
