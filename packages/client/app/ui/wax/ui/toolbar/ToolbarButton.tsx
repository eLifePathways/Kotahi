import type { MouseEvent, ReactNode } from 'react'
import styled, { css, type RuleSet } from 'styled-components'
import { th } from '@coko/client'

import Button, { type ButtonProps } from '../../../shared/Button'

type ToolbarButtonProps = Omit<
  ButtonProps,
  'aria-label' | 'aria-pressed' | 'size' | 'title' | 'type'
> & {
  active?: boolean
  label?: ReactNode
  title: string
}

const StyledButton = styled(Button)<{ $active: boolean }>`
  font-size: ${th('fontSizeBaseSmall')};

  .ant-btn-icon {
    display: flex;
    line-height: 0;
  }

  ${(props): RuleSet | false =>
    props.$active &&
    css`
      /* stylelint-disable declaration-no-important */
      &&&,
      &&&:hover {
        background: ${th('colorPrimary')};
        color: ${th('colorTextReverse')} !important;
      }
    `}
`

const preventFocusLoss = (event: MouseEvent): void => event.preventDefault()

const ToolbarButton = ({
  active,
  disabled = false,
  label,
  title,
  ...props
}: ToolbarButtonProps): ReactNode => (
  <StyledButton
    onMouseDown={preventFocusLoss}
    {...props}
    $active={!!active}
    aria-label={title}
    aria-pressed={active}
    disabled={disabled}
    size="small"
    title={title}
    type="text"
  >
    {label}
  </StyledButton>
)

export default ToolbarButton
