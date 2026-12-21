import type { ReactNode } from 'react'
import type { Command, EditorState } from 'prosemirror-state'

import ToolbarButton from './ToolbarButton'
import { useWax } from '../../editor'

/**
 * Used by other buttons to run a command.
 *
 * Commands run on the active editor (the main editor or a focused note) unless
 * `target` is 'main', eg. for undo and redo, whose history lives in the main
 * editor.
 */
type CommandButtonProps = {
  command: Command
  active?: boolean
  isEnabled?: (state: EditorState) => boolean
  target?: 'active' | 'main'
  icon?: ReactNode
  label?: ReactNode
  title: string
  className?: string
}

const CommandButton = ({
  command,
  active,
  isEnabled,
  target = 'active',
  icon,
  label,
  title,
  className,
}: CommandButtonProps): ReactNode => {
  const wax = useWax()
  const { view, state } = target === 'main' ? wax : wax.active
  const enabled = isEnabled ? isEnabled(state) : command(state)

  const run = (): void => {
    if (!view || !enabled) return
    command(view.state, view.dispatch, view)
    view.focus()
  }

  return (
    <ToolbarButton
      active={active}
      className={className}
      disabled={!enabled}
      icon={icon}
      label={label}
      onClick={run}
      title={title}
    />
  )
}

export default CommandButton
