import { useMemo, useState, type ReactNode } from 'react'
import type { EditorView } from 'prosemirror-view'
import { useTranslation } from 'react-i18next'
import styled, { css, type RuleSet } from 'styled-components'
import { grid, th } from '@coko/client'
import { ChevronDown, ChevronUp, Send } from '../../base/Icons'

import Button from '../../shared/Button'
import {
  WaxProvider,
  WaxSurface,
  useWax,
  type FeatureSet,
  type SchemaOrder,
} from '../editor'
import blockQuote from '../features/blockQuote'
import code from '../features/code'
import emphasis from '../features/emphasis'
import headings from '../features/headings'
import link from '../features/link'
import lists from '../features/lists'
import mention, { type MentionUser } from '../features/mention'
import notes from '../features/notes'
import smallCaps from '../features/smallCaps'
import strikethrough from '../features/strikethrough'
import strong from '../features/strong'
import submitOnEnter from '../features/submitOnEnter'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import title from '../features/title'
import underline from '../features/underline'
import { WordCount } from '../ui'
import { SimpleToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'

const chatOrder: SchemaOrder = {
  nodes: [
    'doc',
    'text',
    'hard_break',
    'paragraph',
    'blockquote',
    'footnote',
    'list_item',
    'bulletlist',
    'orderedlist',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
    'title',
  ],
  marks: [
    'mention_tag',
    'code',
    'strong',
    'em',
    'subscript',
    'superscript',
    'strikethrough',
    'underline',
    'smallcaps',
    'link',
  ],
}

type ChatFeatureOptions = {
  onEnterPress: (html: string) => void
  mentionUsers: () => MentionUser[]
}

export const chatFeatureSet = ({
  onEnterPress,
  mentionUsers,
}: ChatFeatureOptions): FeatureSet => ({
  features: [
    mention({ users: mentionUsers }),
    submitOnEnter({ onSubmit: onEnterPress }),
    code,
    strong,
    emphasis,
    subscript,
    superscript,
    strikethrough,
    underline,
    smallCaps,
    link,
    blockQuote,
    lists,
    notes,
    headings,
    title,
  ],
  schemaOrder: chatOrder,
})

/* stylelint-disable string-quotes, declaration-block-no-redundant-longhand-properties */

/* All styles regarding ProseMirror surface and elements */

const chatElements = css`
  /* stylelint-disable selector-class-pattern */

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
  grid-area: editor;
  margin-top: 8px;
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

  ${chatElements}
`

const ChatSurface = styled(WaxSurface)`
  & > [contenteditable] {
    background: ${th('colorBackground')};
    max-height: 60vh;
    padding: 9px;
  }
`

const ReadOnlySimpleEditorDiv = styled.div`
  background: ${th('colorBackground')};
  grid-area: editor;
  position: relative;

  & > div {
    height: unset; /* overrides the height: 100% set by Wax, which can be insufficient for content */
  }

  ${chatElements}
`

const SendButton = styled(Button)`
  margin-left: 10px;
`

const Row = styled.div`
  align-items: flex-end;
  display: flex;
`

type ToggleColors = { base: string; hover: string; icon: string }

const toggleColors = (open: boolean): ToggleColors =>
  open
    ? {
        base: 'color.brand1.base',
        hover: 'color.brand1.tint25',
        icon: 'color.textReverse',
      }
    : { base: 'color.textReverse', hover: 'color.gray80', icon: 'color.text' }

const ToggleLink = styled.a<{ $isTopBarOpen: boolean }>`
  align-items: center;
  background-color: ${(props): RuleSet => css`
    ${th(toggleColors(props.$isTopBarOpen).base)}
  `};
  border: 1px solid ${th('color.gray50')};
  border-radius: ${th('borderRadius')};
  display: flex;
  /* Matches InputWrapper's min-height (SuperChatInput/style.jsx) so the
     toolbar toggle lines up with the input box beside it. */
  height: 40px;
  justify-content: center;
  margin-right: 10px;
  padding: 21px 0 20px;

  &:hover {
    background-color: ${(props): RuleSet => css`
      ${th(toggleColors(props.$isTopBarOpen).hover)}
    `};
  }

  svg {
    stroke: ${(props): RuleSet => css`
      ${th(toggleColors(props.$isTopBarOpen).icon)}
    `};
    width: 0.8em;
  }
`

const ToggleIcon = styled.span`
  display: inline-flex;
  padding: ${grid(1)};
`

type ToolbarButtonProps = {
  onClick: () => void
  isTopBarOpen: boolean
}

const ToolbarButton = ({
  onClick,
  isTopBarOpen,
}: ToolbarButtonProps): ReactNode => {
  const { t } = useTranslation()

  return (
    <ToggleLink
      $isTopBarOpen={isTopBarOpen}
      onClick={onClick}
      title={isTopBarOpen ? t('chat.Hide formatting') : t('chat.Formatting')}
    >
      <ToggleIcon role="img">
        {isTopBarOpen ? <ChevronDown /> : <ChevronUp />}
      </ToggleIcon>
    </ToggleLink>
  )
}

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
    <div>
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
                  <ChatSurface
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
        {!readonly ? <WordCount /> : null}
      </WaxProvider>
    </div>
  )
}

export default ChatWaxEditor
