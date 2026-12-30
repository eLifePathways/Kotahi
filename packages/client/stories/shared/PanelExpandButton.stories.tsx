import { useState, type ReactNode } from 'react'

import preview from '../../.storybook/preview'
import { Chat, Comment } from '../../app/ui/base/Icons'
import PanelExpandButton from '../../app/ui/shared/PanelExpandButton'

type DemoProps = {
  count?: number
  icon?: ReactNode
  initialOpen?: boolean
  label?: string
}

const Demo = ({
  count,
  icon = <Chat aria-hidden />,
  initialOpen = false,
  label = 'Show Chat',
}: DemoProps): ReactNode => {
  const [isOpen, setIsOpen] = useState(initialOpen)

  return (
    <PanelExpandButton
      count={count}
      icon={icon}
      isOpen={isOpen}
      label={label}
      onClick={() => setIsOpen(prev => !prev)}
    />
  )
}

const meta = preview.meta({
  component: PanelExpandButton,
})

/**
 * `PanelExpandButton` opens a `SlidingPanel`, such as the chat panel or the
 * manuscript editor's comments. It hides itself while the panel is open.
 * Callers pass the icon, the label and a `data-testid` for that panel.
 */
export const Visible = meta.story({
  render: () => <Demo />,
})

export const Hidden = meta.story({
  render: () => <Demo initialOpen />,
})

export const WithCount = meta.story({
  render: () => <Demo count={3} />,
})

export const WithDoubleDigitCount = meta.story({
  render: () => <Demo count={42} />,
})

export const WithCountOverLimit = meta.story({
  render: () => <Demo count={150} />,
})

/**
 * The manuscript editor uses it to reopen the comments column, with the
 * number of comments as the count.
 */
export const Comments = meta.story({
  render: () => (
    <Demo count={2} icon={<Comment aria-hidden />} label="Show comments" />
  ),
})
