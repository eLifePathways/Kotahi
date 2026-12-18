import { css, createGlobalStyle } from 'styled-components'
import { th, grid } from '@coko/client'

const globalStyles = css`
  /* stylelint-disable declaration-no-important */

  html {
    box-sizing: border-box;
    display: flex;
    min-height: 100%;
    overflow: hidden;
    width: 100%;
  }

  body {
    background-color: ${th('color.backgroundA')};
    box-sizing: border-box;
    color: ${th('color.text')};
    font-family: ${th('fontInterface')};
    font-size: ${th('fontSizeBase')};
    height: 100%;
    line-height: ${th('lineHeightBase')};
    overscroll-behavior-y: none;
    width: 100%;
  }

  #root {
    height: 100%;
    width: 100%;
  }

  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }

  * {
    border: 0;
    font-weight: inherit;
    margin: 0;
    outline: 0;
    padding: 0;
    text-decoration: none;
    text-rendering: optimizelegibility;
  }

  /* :root a beats antd's low-contrast a:focus-visible ring */
  :focus-visible,
  :root a:focus-visible {
    outline: 2px solid ${th('color.brand1.base')};
    outline-offset: 2px;
  }

  a {
    color: ${th('color.brand1.base')};
    text-decoration: none !important;
  }

  button {
    background: transparent;
    color: inherit;
    cursor: pointer;
    font: inherit;
  }

  strong,
  b {
    font-weight: bold;
  }

  u {
    text-decoration: underline;
  }

  sub,
  sup {
    line-height: 0;
  }

  code,
  kbd,
  pre,
  samp {
    font-family: ${th('fontMonospace')};
  }

  code {
    background-color: ${th('colorFurniture')};
    border-radius: ${th('borderRadius')};
    padding: 0 ${grid(0.5)};
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    font-weight: bold;
  }

  h1 {
    font-size: ${th('fontSizeHeading1')};
    line-height: 1.1;
  }

  h2 {
    font-size: ${th('fontSizeHeading2')};
    line-height: 1.15;
  }

  h3 {
    font-size: ${th('fontSizeHeading3')};
    line-height: 1.2;
  }

  h4 {
    font-size: ${th('fontSizeHeading4')};
    line-height: 1.25;
  }

  h5 {
    font-size: ${th('fontSizeHeading5')};
    line-height: 1.3;
  }

  h6 {
    font-size: ${th('fontSizeHeading6')};
    line-height: 1.35;
  }

  mark {
    background-color: ${th('colorPrimaryVeryLight')};
  }

  /* Ant notifications */

  .ant-notification-notice {
    padding: ${grid(6)} !important;

    > button {
      top: calc(${grid(6)} + 3px) !important;
      right: ${grid(6)} !important;
    }
  }

  .ant-notification-notice-progress::-webkit-progress-value {
    background: ${th('colorBorder')} !important;
  }

  .ant-notification-notice-progress::-moz-progress-bar {
    background: ${th('colorBorder')} !important;
  }

  .ant-notification-notice-with-icon > div.ant-notification-notice-title {
    margin-bottom: 0 !important;
  }

  .ant-notification-notice-success {
    border-left: 5px solid ${th('colorSuccess')};
  }

  .ant-notification-notice-error {
    border-left: 5px solid ${th('colorError')};
  }

  .ant-notification-notice-warning {
    border-left: 5px solid ${th('colorWarning')};
  }

  .ant-notification-notice-info {
    border-left: 5px solid ${th('colorInfo')};
  }

  /* Ant table filter dropdown - portaled outside the table, so this can't
     live in Table.tsx's scoped styles */

  .ant-table-filter-dropdown-btns .ant-btn:focus-visible {
    outline: 2px solid ${th('colorPrimary')};
    outline-offset: 2px;
  }

  .ant-table-filter-dropdown [role='menu']:focus-visible {
    outline: 3px solid ${th('colorPrimary')};
    outline-offset: -2px;
  }
`

export default createGlobalStyle`${globalStyles}`
