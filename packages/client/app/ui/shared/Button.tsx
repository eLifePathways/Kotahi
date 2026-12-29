import { type ComponentProps, type ReactNode } from 'react'
import styled, { css, type RuleSet } from 'styled-components'
import { Button as AntButton } from 'antd'
import { darken, th, grid } from '@coko/client'

import Spinner from './Spinner'

type AntButtonProps = ComponentProps<typeof AntButton>

type Size = 'small' | 'medium' | 'large'

export type ButtonProps = Omit<AntButtonProps, 'size'> & {
  reverse?: boolean
  size?: Size
}

// our own size scale, applied as explicit height/padding below - antd's
// 'size' prop is only used to get its built-in icon/font-size scaling
const ANTD_SIZE: Record<Size, 'small' | 'middle' | 'large'> = {
  small: 'small',
  medium: 'middle',
  large: 'large',
}

const sizeDimensions: Record<Size, RuleSet> = {
  small: css`
    /* stylelint-disable declaration-no-important */
    height: ${grid(6)} !important;
    padding-inline: ${grid(2)} !important;
  `,
  medium: css`
    height: ${grid(8)} !important;
    padding-inline: ${grid(4)} !important;
  `,
  large: css`
    height: ${grid(10)} !important;
    padding-inline: ${grid(4)} !important;
  `,
}

const spinnerSize: Record<Size, number> = {
  small: 3,
  medium: 4,
  large: 4,
}

const iconOnlyWidth: Record<Size, RuleSet> = {
  small: css`
    width: ${grid(6)} !important;
  `,
  medium: css`
    width: ${grid(8)} !important;
  `,
  large: css`
    width: ${grid(10)} !important;
  `,
}

const StyledButton = styled(AntButton)<{
  $reverse?: boolean
  $ghost?: boolean
  $size: Size
  $iconOnly: boolean
  $block?: boolean
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: none !important;
  font-size: ${th('fontSizeBase')};
  ${(props): RuleSet => sizeDimensions[props.$size]}

  ${(props): RuleSet | false =>
    props.$size === 'small' &&
    css`
      font-size: ${th('fontSizeBaseSmall')};
    `}

  ${(props): RuleSet | false => {
    if (props.disabled || props.type !== 'primary' || props.$ghost) return false
    const color = props.danger ? 'colorError' : 'colorPrimary'

    return css`
      background-color: ${th(color)};

      &:hover,
      &:focus,
      &:active {
        background-color: ${darken(color, 0.25)} !important;
      }
    `
  }}

  ${(props): RuleSet | false => {
    if (props.disabled || (props.type === 'primary' && !props.$ghost))
      return false
    const color = props.danger ? 'colorError' : 'colorPrimary'

    return css`
      &:hover,
      &:focus,
      &:active {
        border-color: ${darken(color, 0.25)} !important;
        color: ${darken(color, 0.25)} !important;
      }
    `
  }}

  ${(props): RuleSet | false =>
    props.$iconOnly &&
    !props.$block &&
    css`
      ${iconOnlyWidth[props.$size]}
      padding-inline: 0 !important;
    `}

  ${(props): RuleSet | false =>
    props.$iconOnly &&
    !!props.$block &&
    css`
      padding-inline: 0 !important;
    `}

  ${(props): RuleSet | false =>
    props.$iconOnly &&
    css`
      .ant-btn-icon {
        display: flex;
      }
    `}

  ${(props): RuleSet | false =>
    props.$reverse &&
    props.$ghost &&
    css`
      color: ${th('colorTextReverse')};
      border-color: ${th('colorTextReverse')};
      border-width: 2px;
      background-color: transparent;

      &:hover,
      &:focus {
        color: ${th('colorTextReverse')} !important;
        border-color: ${th('colorTextReverse')} !important;
        background-color: ${th('colorOverlayWhiteHover')} !important;
      }

      &:active {
        color: ${th('colorTextReverse')} !important;
        border-color: ${th('colorTextReverse')} !important;
        background-color: ${th('colorOverlayWhitePressed')} !important;
      }

      &:focus-visible {
        outline: 2px solid ${th('colorTextReverse')} !important;
        outline-offset: 2px !important;
        box-shadow: none !important;
      }
    `}

  ${(props): RuleSet | false =>
    props.$reverse &&
    !props.$ghost &&
    css`
      color: ${th('colorPrimary')};
      border-color: ${th('colorTextReverse')};
      background-color: ${th('colorTextReverse')};

      &:hover,
      &:focus {
        color: ${th('colorPrimary')} !important;
        border-color: ${th('colorTextReverse')} !important;
        background:
          linear-gradient(
            ${th('colorOverlayBlackHover')},
            ${th('colorOverlayBlackHover')}
          ),
          ${th('colorTextReverse')} !important;
      }

      &:active {
        color: ${th('colorPrimary')} !important;
        border-color: ${th('colorTextReverse')} !important;
        background:
          linear-gradient(
            ${th('colorOverlayBlackPressed')},
            ${th('colorOverlayBlackPressed')}
          ),
          ${th('colorTextReverse')} !important;
      }

      &:focus-visible {
        outline: 2px solid ${th('colorTextReverse')} !important;
        outline-offset: 2px !important;
        box-shadow: none !important;
      }
    `}
`

const LoadingSpinner = styled(Spinner)`
  display: block;
`

const Button = ({
  reverse,
  ghost,
  block,
  size = 'large',
  loading,
  type,
  children,
  ...props
}: ButtonProps): ReactNode => {
  const loadingConfig = loading && {
    ...(typeof loading === 'object' ? loading : {}),
    icon: (
      <LoadingSpinner
        reverse={reverse ? !!ghost : type === 'primary' && !ghost}
        size={spinnerSize[size]}
      />
    ),
  }

  return (
    <StyledButton
      $block={block}
      $ghost={ghost}
      $iconOnly={!children}
      $reverse={reverse}
      $size={size}
      block={block}
      ghost={ghost}
      loading={loadingConfig}
      size={ANTD_SIZE[size]}
      type={type}
      {...props}
    >
      {children}
    </StyledButton>
  )
}

export default Button
