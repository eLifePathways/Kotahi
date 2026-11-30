import { css } from 'styled-components'
import { th } from '@coko/client'

const baseStyles = css`
  /* stylelint-disable selector-class-pattern */
  .ProseMirror {
    background: ${th('colorBackground')};
    color: ${th('colorText')};
    font-family: ${th('fontReading')};
    font-size: ${th('fontSizeBaseSmall')};
    line-height: 1.6;

    &:focus {
      outline: none;
    }
  }

  .ProseMirror *::selection {
    background-color: ${th('colorPrimaryVeryLight')};
    color: ${th('colorText')};
  }

  .empty-node::before {
    color: ${th('color.gray50')};
    font-style: italic;
  }
`

export default baseStyles
