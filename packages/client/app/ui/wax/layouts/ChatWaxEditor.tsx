import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'
import { grid } from '@coko/client'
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
import submitOnEnter, { isEmpty, submit } from '../features/submitOnEnter'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import title from '../features/title'
import underline from '../features/underline'
import { WordCount } from '../ui'
import { SimpleToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'

// #region features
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
// #endregion features

// #region styled
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
`

const ChatSurface = styled(WaxSurface)`
  flex: 1;

  & > [contenteditable] {
    max-height: 60vh;
    min-height: ${grid(10)};
    padding-block: 7px;
  }
`

const Row = styled.div`
  align-items: flex-end;
  display: flex;
  gap: ${grid(2)};
`
// #endregion styled

/**
 * We keep this as a separate component as it needs useWax, which is only
 * available when nested inside a wax provider.
 */
const SendMessage = (): ReactNode => {
  const { t } = useTranslation()
  const { view, state } = useWax()
  const label = t('chat.Send')

  const handleClick = (): void => {
    if (!view) return
    submit(view)
    view.focus()
  }

  return (
    <Button
      aria-label={label}
      data-cy="chat-input-send-button"
      disabled={isEmpty(state)}
      icon={<Send />}
      onClick={handleClick}
      title={label}
      type="primary"
    />
  )
}

export type ChatWaxEditorProps = {
  mentionUsers?: MentionUser[]
  onChange?: (html: string) => void
  onEnterPress?: (html: string) => void
  readonly?: boolean
  value?: string
}

const ChatWaxEditor = ({
  mentionUsers,
  onChange,
  onEnterPress,
  readonly = false,
  value = '',
}: ChatWaxEditorProps): ReactNode => {
  const { t } = useTranslation()
  const [isTopBarOpen, setIsTopBarOpen] = useState(false)
  const latest = useLatest({ onEnterPress, mentionUsers })

  const toggleLabel = isTopBarOpen
    ? t('chat.Hide formatting')
    : t('chat.Formatting')

  const ToggleIcon = isTopBarOpen ? ChevronDown : ChevronUp
  const toggleButtonType = isTopBarOpen ? 'primary' : 'default'

  const handleToggle = (): void => {
    setIsTopBarOpen(!isTopBarOpen)
  }

  const featureSet = useMemo(
    () =>
      chatFeatureSet({
        onEnterPress: (html): void => latest.current?.onEnterPress?.(html),
        mentionUsers: (): MentionUser[] => latest.current?.mentionUsers ?? [],
      }),
    [latest],
  )

  return (
    <Wrapper>
      <WaxProvider
        featureSet={featureSet}
        onChange={onChange}
        placeholder={t('chat.Your message here...')}
        value={value}
      >
        {readonly && <WaxSurface readonly />}

        {!readonly && isTopBarOpen && <SimpleToolbar />}

        {!readonly && (
          <Row>
            <Button
              aria-expanded={isTopBarOpen}
              aria-label={toggleLabel}
              icon={<ToggleIcon />}
              onClick={handleToggle}
              title={toggleLabel}
              type={toggleButtonType}
            />
            <ChatSurface focusOnMount />
            <SendMessage />
          </Row>
        )}

        {!readonly && <WordCount />}
      </WaxProvider>
    </Wrapper>
  )
}

export default ChatWaxEditor
