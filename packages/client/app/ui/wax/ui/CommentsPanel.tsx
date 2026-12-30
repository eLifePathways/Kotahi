import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Input } from 'antd'
import type { TextAreaRef } from 'antd/es/input/TextArea'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { sortBy } from 'lodash'
import { TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import { Check, Comment as CommentIcon } from '../../base/Icons'
import Button from '../../shared/Button'
import EmptyState from '../../shared/EmptyState'
import { useWax } from '../editor'
import {
  commentsPanelClass,
  getActiveComment,
  getComments,
  replyToComment,
  resolveComment,
  setCommentsFocused,
  type Comment,
} from '../features/comments'

dayjs.extend(relativeTime)

type CommentUser = { userId: string; displayName: string }

const goTo = (view: EditorView | undefined, pos: number): void => {
  if (!view) return
  view.dispatch(
    view.state.tr
      .setSelection(TextSelection.create(view.state.doc, pos))
      .scrollIntoView(),
  )
  view.focus()
}

const Entry = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
`

const Form = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};

  &:not(:first-child) {
    border-top: 1px solid ${th('color.gray90')};
    padding-top: ${grid(3)};
  }
`

const Actions = styled.div`
  align-items: center;
  display: flex;
  gap: ${grid(2)};
  justify-content: flex-end;
`

const ResolveButton = styled(Button)`
  margin-right: auto;
`

const Track = styled.div`
  position: relative;
`

const SlidingList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(3)};
  position: relative;
  transition: transform 0.2s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

const Meta = styled.div`
  align-items: baseline;
  display: flex;
  gap: ${grid(2)};
`

const Author = styled.span`
  font-weight: 500;
`

const Time = styled.time`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
`

const Card = styled.article`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: ${grid(3)};
  margin-left: ${grid(5)};
  padding: ${grid(3)};
  transition:
    margin 0.15s ease,
    background-color 0.15s ease;

  &[aria-current='true'] {
    background-color: ${th('colorBackground')};
    border-left: 4px solid ${th('colorPrimary')};
    padding-left: calc(${grid(3)} - 3px);
    margin-left: 0;
    margin-right: ${grid(5)};
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

type CommentCardProps = {
  active: boolean
  children: ReactNode
  label: string
  onSelect: () => void
}

const CommentCard = ({
  active,
  children,
  label,
  onSelect,
}: CommentCardProps): ReactNode => (
  <Card
    aria-current={active || undefined}
    aria-label={label}
    onClick={onSelect}
    onKeyDown={(event): void => {
      if (event.target === event.currentTarget && event.key === 'Enter')
        onSelect()
    }}
    tabIndex={0}
  >
    {children}
  </Card>
)

type ReplyFormProps = {
  comment: Comment
  user: CommentUser
}

const ReplyForm = ({ comment, user }: ReplyFormProps): ReactNode => {
  const { view } = useWax()
  const [content, setContent] = useState('')
  const inputRef = useRef<TextAreaRef>(null)
  const isNew = comment.data.conversation.length === 0
  const [startedNew] = useState(isNew)

  useEffect(() => {
    if (startedNew) inputRef.current?.focus()
  }, [startedNew])

  const post = (): void => {
    if (!view || !content.trim()) return
    replyToComment(comment.id, { content, timestamp: Date.now(), ...user })(
      view.state,
      view.dispatch,
    )
    setContent('')
    inputRef.current?.focus()
  }

  const resolve = (): void => {
    if (view) resolveComment(comment.id)(view.state, view.dispatch)
    view?.focus()
  }

  return (
    <Form onClick={(event): void => event.stopPropagation()}>
      <Input.TextArea
        aria-label={isNew ? 'Comment' : 'Reply'}
        autoSize={{ minRows: 2 }}
        onChange={(event): void => setContent(event.target.value)}
        placeholder={isNew ? 'Write a comment' : 'Reply'}
        ref={inputRef}
        value={content}
      />
      <Actions>
        {!isNew && (
          <ResolveButton
            icon={<Check aria-hidden />}
            onClick={resolve}
            size="small"
            type="text"
          >
            Resolve
          </ResolveButton>
        )}
        {isNew && (
          <Button onClick={resolve} size="small">
            Cancel
          </Button>
        )}
        <Button
          disabled={!content.trim()}
          onClick={post}
          size="small"
          type="primary"
        >
          Post
        </Button>
      </Actions>
    </Form>
  )
}

type CommentsPanelProps = {
  user: CommentUser
  canReply?: boolean
  className?: string
}

const CommentsPanel = ({
  user,
  canReply = true,
  className,
}: CommentsPanelProps): ReactNode => {
  const { view, state } = useWax()
  const comments: Comment[] = getComments(state)
  const active = getActiveComment(state)
  const activeId = active?.id
  const activeFrom = active?.from
  const trackRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const track = trackRef.current
    const list = listRef.current
    if (!track || !list) return undefined

    const align = (): void => {
      const card = list.querySelector<HTMLElement>('[aria-current="true"]')

      if (!view || !card || activeFrom === undefined) {
        list.style.transform = ''
        return
      }

      const annotationTop = view.coordsAtPos(activeFrom).top
      const naturalTop = track.getBoundingClientRect().top + card.offsetTop
      list.style.transform = `translateY(${annotationTop - naturalTop}px)`
    }

    align()
    window.addEventListener('resize', align)
    return (): void => window.removeEventListener('resize', align)
  }, [view, activeId, activeFrom, state.doc, comments.length])

  return (
    <Track
      className={
        className ? `${commentsPanelClass} ${className}` : commentsPanelClass
      }
      onBlur={(event): void => {
        const next = event.relatedTarget

        if (
          view &&
          !event.currentTarget.contains(next) &&
          !view.dom.contains(next)
        )
          setCommentsFocused(false)(view.state, view.dispatch)
      }}
      ref={trackRef}
    >
      <SlidingList aria-label="Comments" ref={listRef} role="region">
        {comments.length === 0 && (
          <EmptyState
            description={
              view?.editable
                ? 'Select some text and choose Comment to start a discussion.'
                : 'Comments on this text will appear here.'
            }
            icon={<CommentIcon />}
            title="No comments yet"
          />
        )}
        {sortBy(comments, c => c.from).map(comment => {
          const isActive = comment.id === activeId

          return (
            <CommentCard
              active={isActive}
              key={comment.id}
              label="Comment"
              onSelect={(): void => goTo(view, comment.from)}
            >
              {comment.data.conversation.map(entry => (
                <Entry key={entry.timestamp}>
                  <Meta>
                    <Author>{entry.displayName}</Author>
                    <Time
                      dateTime={new Date(entry.timestamp).toISOString()}
                      title={new Date(entry.timestamp).toLocaleString()}
                    >
                      {dayjs(entry.timestamp).fromNow()}
                    </Time>
                  </Meta>
                  <div>{entry.content}</div>
                </Entry>
              ))}
              {isActive && canReply ? (
                <ReplyForm comment={comment} user={user} />
              ) : null}
            </CommentCard>
          )
        })}
      </SlidingList>
    </Track>
  )
}

export default CommentsPanel
