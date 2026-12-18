import type { MouseEvent, ReactNode } from 'react'
import styled, { css, type RuleSet } from 'styled-components'
import { th } from '@coko/client'

import Button from '../../shared/Button'

type ToolbarButtonProps = {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  icon?: ReactNode
  label?: ReactNode
  title: string
  className?: string
}

const StyledButton = styled(Button)<{ $active: boolean }>`
  font-size: ${th('fontSizeBaseSmall')};

  ${(props): RuleSet | false =>
    props.$active &&
    css`
      &&&,
      &&&:hover {
        background: ${th('colorBackgroundHue')};
        color: ${th('colorPrimary')};
      }
    `}
`

const preventFocusLoss = (event: MouseEvent): void => event.preventDefault()

const ToolbarButton = ({
  onClick,
  active,
  disabled = false,
  icon,
  label,
  title,
  className,
}: ToolbarButtonProps): ReactNode => (
  <StyledButton
    $active={!!active}
    aria-label={title}
    aria-pressed={active}
    className={className}
    disabled={disabled}
    icon={icon}
    onClick={onClick}
    onMouseDown={preventFocusLoss}
    size="small"
    title={title}
    type="text"
  >
    {label}
  </StyledButton>
)

export default ToolbarButton
