import { useMemo, useState, type ReactNode } from 'react'
import type { EditorView } from 'prosemirror-view'
import { useTranslation } from 'react-i18next'
import styled, { css, type RuleSet } from 'styled-components'
import { th } from '@coko/client'
import { Send } from '../../base/Icons'

import Button from '../../shared/Button'
import { WaxProvider, WaxSurface, useWax } from '../editor'
import type { MentionUser } from '../features/mention'
import { WordCount } from '../ui'
import baseStyles from './styles/baseStyles'
import { chatFeatureSet } from './featureSets'
import ToolbarButton from './shared/ChatToolbarButton'
import { SimpleToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'

/* stylelint-disable string-quotes, declaration-block-no-redundant-longhand-properties */

/* All styles regarding ProseMirror surface and elements */

const chatElements = css`
  /* stylelint-disable selector-class-pattern */
  ${baseStyles}

  h1 {
    font-size: 1.75em;
    font-weight: 500;
    margin: 1em 0;
  }

  h2 {
    font-size: 1.625em;
    font-weight: 500;
    margin: 1em 0;
  }

  h3 {
    font-size: 1.5em;
    font-weight: 500;
    margin: 1em 0;
  }

  h4 {
    font-size: 1.375em;
    font-weight: 500;
    margin: 1em 0;
  }

  h5 {
    font-size: 1.25em;
    font-weight: 500;
    margin: 1em 0;
  }

  h6 {
    font-size: 1.125em;
    font-weight: 500;
    margin: 1em 0;
  }

  /* added for figure weirdness */

  figure {
    border: 1px solid ${th('color.brand1.base')};
    margin-bottom: 1rem;
    margin-top: 1.5rem;
    padding: 1rem;
    position: relative;
  }

  figure::before {
    color: ${th('color.brand1.base')};
    content: 'Figure:';
    font-size: 75%;
    left: 0;
    letter-spacing: 0.5px;
    position: absolute;
    text-transform: uppercase;
    top: -1.25rem;
  }

  figure:hover::before {
    content: 'Click to add a caption';
  }

  figcaption {
    border: 1px solid ${th('color.brand1.base')};
    margin-top: 1rem;
    padding: 1rem;
    position: relative;
  }

  figcaption::before {
    color: ${th('color.brand1.base')};
    content: 'Caption:';
    font-size: 75%;
    left: 0;
    letter-spacing: 0.5px;
    position: absolute;
    text-transform: uppercase;
    top: -1.25rem;
  }

  .ProseMirror p:first-child,
  .ProseMirror h1:first-child,
  .ProseMirror h2:first-child,
  .ProseMirror h3:first-child,
  .ProseMirror h4:first-child,
  .ProseMirror h5:first-child,
  .ProseMirror h6:first-child {
    margin-top: 0;
  }

  /* stylelint-disable-next-line selector-type-no-unknown */
  .ProseMirror fakecursor {
    /* stylelint-disable-next-line declaration-no-important */
    visibility: hidden !important;
  }
`

// these are for the simple editor

const SimpleGrid = styled.div<{ $readonly?: boolean }>`
  display: grid;
  grid-template-areas: 'menu' 'editor';

  ${(props): RuleSet =>
    props.$readonly
      ? css`
          grid-template-rows: 0 1fr;
        `
      : css`
          grid-template-rows: minmax(40px, auto) 1fr;
        `}
`

const SimpleMenu = styled.div`
  border-top: 1px solid ${th('color.gray90')};
  display: flex;
  flex-wrap: wrap;
  left: -12px;
  user-select: none;
  /* _______________________                                              */
  /* |__100%_MENU__|_______|                                              */
  /* |             | SEND  | <- Send Button                               */
  /* |             | 50px  |                                              */
  /* |---------------------|                                              */
  /* |_____________________|                                              */
  /*     ^-- Adding 50px to 100% Menu Makes it occupy the whole container */
  width: calc(100% + 50px);
  z-index: 1;

  /* TODO: this no longer works! */
  button[title='Special Characters'] + div {
    bottom: 34px;
    left: -372px;
    top: initial;
  }

  .Dropdown-menu {
    bottom: 38px;
    top: initial;
  }

  :focus-within {
    z-index: 1000;
  }
`

const SimpleEditorDiv = styled.div`
  border: 1px solid ${th('color.gray60')};
  border-radius: ${th('borderRadius')};
  grid-area: editor;
  margin-top: 8px;
  max-height: 60vh;
  overflow: auto;
  padding: 9px;
  width: 100%;

  /* SimpleEditorDiv contains - TWO <divs />   */
  /* 1. Div for Input                          */
  /* 2. Div for Wax Overlay                    */
  /* We select the 2nd div                     */
  /* Place the WaxOverlay above the link icon  */
  & > div:nth-child(2) {
    left: 0;
    top: -60px;
  }

  p {
    /* stylelint-disable-next-line declaration-no-important */
    margin-bottom: 0 !important;
  }

  &:focus-within {
    border: 1px solid ${th('color.brand1.base')};
  }

  .error & {
    border: 1px solid ${th('colorError')};
  }

  ${chatElements}
`

const ReadOnlySimpleEditorDiv = styled.div`
  grid-area: editor;
  position: relative;

  & > div {
    height: unset; /* overrides the height: 100% set by Wax, which can be insufficient for content */
  }

  ${chatElements}
`

const SimpleInfoContainer = styled.div`
  display: flex;
  flex-flow: row wrap;
  justify-content: flex-end;
  width: 100%;

  div:focus-within > & {
    z-index: 1000;
  }
`

const SendButton = styled(Button)`
  margin-left: 10px;
`

const Row = styled.div`
  align-items: flex-end;
  display: flex;
`

const pressEnter = (view: EditorView): boolean => {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    code: 'Enter',
    key: 'Enter',
    keyCode: 13,
  })

  return !!view.someProp('handleKeyDown', handle => handle(view, event))
}

const SendMessage = (): ReactNode => {
  const { t } = useTranslation()
  const { view } = useWax()
  const label = t('chat.Send')

  return (
    <SendButton
      aria-label={label}
      data-cy="chat-input-send-button"
      icon={<Send size={18} />}
      onClick={(): void => {
        if (!view) return
        pressEnter(view)
        view.focus()
      }}
      title={label}
      type="primary"
    />
  )
}

export type ChatWaxEditorProps = {
  value?: string
  validationStatus?: string
  readonly?: boolean
  autoFocus?: boolean
  onChange?: (html: string) => void
  placeholder?: string
  spellCheck?: boolean
  onEnterPress?: (html: string) => void
  mentionUsers?: MentionUser[]
  editorType?: string
}

const ChatWaxEditor = ({
  value = '',
  validationStatus,
  readonly = false,
  autoFocus = false,
  onChange,
  placeholder = '',
  spellCheck = false,
  onEnterPress,
  mentionUsers,
  editorType,
}: ChatWaxEditorProps): ReactNode => {
  const [isTopBarOpen, setIsTopBarOpen] = useState(false)
  const latest = useLatest({ onEnterPress, mentionUsers })

  const featureSet = useMemo(
    () =>
      chatFeatureSet({
        onEnterPress: (html): void => latest.current?.onEnterPress?.(html),
        mentionUsers: (): MentionUser[] => latest.current?.mentionUsers ?? [],
      }),
    [latest],
  )

  return (
    <div className={validationStatus}>
      <WaxProvider
        featureSet={featureSet}
        onChange={onChange}
        placeholder={placeholder}
        value={value}
      >
        <SimpleGrid $readonly={readonly}>
          {readonly ? (
            <ReadOnlySimpleEditorDiv className="wax-surface-scroll">
              <WaxSurface
                className={editorType}
                focusOnMount={autoFocus}
                readonly={readonly}
                spellCheck={spellCheck}
              />
            </ReadOnlySimpleEditorDiv>
          ) : (
            <>
              {isTopBarOpen ? (
                <SimpleMenu>
                  <SimpleToolbar />
                </SimpleMenu>
              ) : null}
              <Row>
                <ToolbarButton
                  isTopBarOpen={isTopBarOpen}
                  onClick={(): void => setIsTopBarOpen(!isTopBarOpen)}
                />
                <SimpleEditorDiv className="wax-surface-scroll">
                  <WaxSurface
                    className={editorType}
                    focusOnMount={autoFocus}
                    readonly={readonly}
                    spellCheck={spellCheck}
                  />
                </SimpleEditorDiv>
                <SendMessage />
              </Row>
            </>
          )}
        </SimpleGrid>
        {!readonly ? (
          <SimpleInfoContainer>
            <WordCount />
          </SimpleInfoContainer>
        ) : null}
      </WaxProvider>
    </div>
  )
}

export default ChatWaxEditor
