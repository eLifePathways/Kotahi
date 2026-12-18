import type { ReactNode } from 'react'
import { ArrowUp, BulletList, OrderedList, Outdent } from '../../base/Icons'

import CommandButton from './CommandButton'
import ToolbarButton from './ToolbarButton'
import { useWax } from '../editor'
import { toggleBulletList, toggleOrderedList } from '../features/lists'

export const BulletListButton = (): ReactNode => {
  const { isNodeActive } = useWax()

  return (
    <CommandButton
      active={isNodeActive('bulletlist')}
      command={toggleBulletList}
      icon={<BulletList />}
      title="Bullet list"
    />
  )
}

export const OrderedListButton = (): ReactNode => {
  const { isNodeActive } = useWax()

  return (
    <CommandButton
      active={isNodeActive('orderedlist')}
      command={toggleOrderedList}
      icon={<OrderedList />}
      title="Numbered list"
    />
  )
}

export const LiftButton = (): ReactNode => {
  const { commands, can } = useWax()

  return (
    <ToolbarButton
      disabled={!can.lift()}
      icon={<Outdent />}
      onClick={(): void => {
        commands.lift()
      }}
      title="Lift out of enclosing block"
    />
  )
}

export const JoinUpButton = (): ReactNode => {
  const { commands, can } = useWax()

  return (
    <ToolbarButton
      disabled={!can.joinUp()}
      icon={<ArrowUp />}
      onClick={(): void => {
        commands.joinUp()
      }}
      title="Join with above block"
    />
  )
}

export const BlockQuoteButton = (): ReactNode => {
  const { commands, can, isNodeActive } = useWax()

  return (
    <ToolbarButton
      active={isNodeActive('blockquote')}
      disabled={!can.wrapIn('blockquote')}
      label="❝"
      onClick={(): void => {
        commands.wrapIn('blockquote')
      }}
      title="Block quote"
    />
  )
}
