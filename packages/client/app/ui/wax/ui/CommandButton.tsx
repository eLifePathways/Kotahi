import type { ReactNode } from 'react'
import type { Command, EditorState } from 'prosemirror-state'

import ToolbarButton from './ToolbarButton'
import useCommand from './useCommand'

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
  target,
  icon,
  label,
  title,
  className,
}: CommandButtonProps): ReactNode => {
  const { enabled, run } = useCommand(command, isEnabled, target)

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
