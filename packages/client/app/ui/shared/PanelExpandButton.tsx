import type { ReactNode } from 'react'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import { collapseTransition } from '../constants'

// min-width + a large border-radius: round for one digit, pill beyond that.
const Badge = styled.span`
  color: ${th('colorTextReverse')};
  background-color: ${th('colorPrimary')};
  border: 2px solid white;
  border-radius: 999px;
  font-size: ${th('fontSizeBaseSmaller')};

  display: flex;
  align-items: center;
  justify-content: center;

  height: 22px;
  min-width: 22px;

  padding-top: 1px;
  padding-left: 6px;
  padding-right: 6px;

  position: absolute;
  /* left, not right: pill grows rightward instead of from the centre. */
  left: 29px;
  bottom: -8px;
`

// position: relative; anchors Badge
const Button = styled.button<{ $visible: boolean }>`
  color: ${th('colorTextReverse')};
  background-color: ${th('colorPrimary')};
  border-radius: 50%;
  position: relative;

  pointer-events: ${(props): string => (props.$visible ? 'auto' : 'none')};

  display: inline-flex;
  align-items: center;
  justify-content: center;

  height: ${grid(10)};
  width: ${grid(10)};

  opacity: ${(props): string => (props.$visible ? '1' : '0')};
  visibility: ${(props): string => (props.$visible ? 'visible' : 'hidden')};
  transition:
    opacity ${collapseTransition},
    visibility ${collapseTransition};

  > span[role='img'] {
    font-size: 1.2rem;
  }
`

type PanelExpandButtonProps = {
  /** Whether the panel it opens is currently expanded. */
  isOpen: boolean
  /** Called when the user clicks the control. */
  onClick: () => void
  /** Icon for the panel's content. */
  icon: ReactNode
  /** Accessible label. */
  label: string
  /** Badge count, eg. unread messages. Displayed as "99+" above 99. */
  count?: number
  /** Forwarded to the root element, eg. for a parent to position it. */
  className?: string
  'data-testid'?: string
}

/** Round button that opens a SlidingPanel; hidden while the panel is open. */
const PanelExpandButton = ({
  isOpen,
  onClick,
  icon,
  label,
  count,
  className,
  'data-testid': testId,
}: PanelExpandButtonProps): ReactNode => (
  <Button
    $visible={!isOpen}
    aria-label={label}
    className={className}
    data-testid={testId}
    onClick={onClick}
    title={label}
  >
    {icon}
    {!!count && <Badge>{count > 99 ? '99+' : count}</Badge>}
  </Button>
)

export default PanelExpandButton
