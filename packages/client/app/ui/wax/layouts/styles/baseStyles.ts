import { css } from 'styled-components'
import { th } from '@coko/client'

const baseStyles = css`
  .ProseMirror {
    --wax-selection-bg: ${th('colorPrimaryVeryLight')};
    --wax-selection-fg: ${th('colorText')};
    --wax-selection-inactive-bg: ${th('colorPrimaryVeryLight')};
    --wax-selection-inactive-fg: ${th('colorText')};

    background: ${th('colorBackground')};
    color: ${th('colorText')};
    font-family: ${th('fontInterface')};
    font-size: ${th('fontSizeBaseSmall')};
    line-height: 1.6;

    &:focus {
      outline: none;
    }
  }

  .ProseMirror *::selection {
    background-color: var(--wax-selection-bg);
    color: var(--wax-selection-fg);
  }

  .empty-node::before {
    color: ${th('color.gray50')};
    font-style: italic;
  }
`

export default baseStyles
