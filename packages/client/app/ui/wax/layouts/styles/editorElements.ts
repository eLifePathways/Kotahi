import { css } from 'styled-components'
import { grid, th } from '@coko/client'
import lightenBy from '../../../../shared/lightenBy'
import baseStyles from './baseStyles'

// This should only include styles specific to the editor */

const EditorStyles = css`
  /* stylelint-disable selector-class-pattern */
  ${baseStyles}

  .ProseMirror {
    background: unset;
    counter-reset: footnote;
    white-space: pre-wrap;

    & p:first-child,
    & h1:first-child,
    & h2:first-child,
    & h3:first-child,
    & h4:first-child,
    & h5:first-child,
    & h6:first-child {
      margin-top: 0;
    }

    em {
      font-style: italic;
    }
  }

  /* stylelint-disable selector-type-no-unknown */
  .ProseMirror footnote {
    align-items: center;
    background: ${lightenBy('color.brand1.base', 0.7)};
    border-radius: ${grid(2)};
    color: ${th('color.brand1.shade50')};
    cursor: pointer;
    display: inline-flex;
    height: ${grid(4)};
    justify-content: center;
    line-height: 0;
    min-width: ${grid(4)};
    vertical-align: top;

    &:hover {
      background: ${th('color.brand1.tint50')};
    }

    ::after {
      bottom: 0;
      content: counter(footnote);
      counter-increment: footnote;
      font-size: ${grid(3)};
    }
  }

  /* invisible characters */
  .invisible {
    pointer-events: none;
    user-select: none;
  }

  .invisible::before {
    caret-color: inherit;
    color: ${th('color.gray50')};
    display: inline-block;
    font-style: normal;
    font-weight: 400;
    line-height: 1em;
    width: 0;
  }

  .invisible--space::before {
    content: '·';
  }

  .invisible--break::before {
    content: '¬';
  }

  .invisible--par::after {
    content: '¶';
  }

  span.deletion {
    color: red;
    text-decoration: line-through;
  }

  span.insertion {
    color: blue;
  }

  .selected-insertion,
  .selected-deletion,
  .selected-format-change,
  .selected-block-change {
    background-color: #fffacf;
  }

  .format-change {
    border-bottom: 2px solid blue;
  }

  [data-track] {
    position: relative;
  }

  [data-track]::before {
    border-left: 2px solid blue;
    content: '';
    height: 100%;
    left: -10px;
    position: absolute;
  }

  li[data-track]::before,
  li [data-track]::before {
    left: -5px;
  }

  .insertion .show-insertion {
    color: ${th('colorText')};
  }

  .deletion .hide-deletion {
    display: none;
  }

  span.comment {
    border-bottom: 2px solid #ffab20;
    border-radius: 3px 3px 0 0;
  }

  .small-caps {
    font-variant: small-caps;
  }

  span[data-type='inline'] {
    display: inline;
    font-weight: 500;
  }

  span[data-type='inline']::before {
    color: #006f19;
    content: ' | ';
    font-weight: 600;
    margin-left: 0;
  }

  span[data-type='inline']::after {
    color: #006f19;
    content: ' | ';
    display: inline;
    font-weight: 600;
  }

  p[data-type='block'] {
    display: block;
    margin-top: 1em;
  }

  p[data-type='block']::before {
    color: #006f19;
    content: '⌜';
    display: inline;
    font-size: 22px;
    font-weight: 600;
    left: 6px;
    position: relative;
    top: 2px;
  }

  p[data-type='block']::after {
    color: #006f19;
    content: '⌟';
    display: inline;
    font-size: 22px;
    font-weight: 600;
    position: relative;
    right: 6px;
    top: 5px;
  }

  .transform-icon {
    transform: rotate(40deg);
  }
`

export default EditorStyles
