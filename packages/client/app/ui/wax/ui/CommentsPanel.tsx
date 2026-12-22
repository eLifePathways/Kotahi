import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Input } from 'antd'
import { sortBy } from 'lodash'
import { TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import Button from '../../shared/Button'
import ButtonGroup from '../../shared/ButtonGroup'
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
  gap: ${grid(0.5)};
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

const Empty = styled.p`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
  margin: 0;
`

const Meta = styled.div`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
`

const Card = styled.article`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  margin-left: ${grid(5)};
  padding: ${grid(1.5)};
  transition: margin 0.15s ease;

  &[aria-current='true'] {
    border-color: ${th('colorPrimary')};
    box-shadow: 0 0 0 1px ${th('colorPrimary')};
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
  showTitle: boolean
  user: CommentUser
}

const ReplyForm = ({ comment, showTitle, user }: ReplyFormProps): ReactNode => {
  const { view } = useWax()
  const [content, setContent] = useState('')
  const [title, setTitle] = useState(comment.data.title)
  const isNew = comment.data.conversation.length === 0

  const post = (): void => {
    if (!view || !content.trim()) return
    replyToComment(
      comment.id,
      { content, timestamp: Date.now(), ...user },
      showTitle ? title : undefined,
    )(view.state, view.dispatch)
    setContent('')
  }

  const resolve = (): void => {
    if (view) resolveComment(comment.id)(view.state, view.dispatch)
    view?.focus()
  }

  return (
    <Entry onClick={(event): void => event.stopPropagation()}>
      {showTitle && isNew ? (
        <Input
          aria-label="Comment title"
          onChange={(event): void => setTitle(event.target.value)}
          placeholder="Title"
          value={title}
        />
      ) : null}
      <Input.TextArea
        aria-label={isNew ? 'Comment' : 'Reply'}
        autoSize={{ minRows: 2 }}
        onChange={(event): void => setContent(event.target.value)}
        placeholder={isNew ? 'Write a comment' : 'Reply'}
        value={content}
      />
      <ButtonGroup justify="right">
        <Button onClick={resolve} size="small">
          {isNew ? 'Cancel' : 'Resolve'}
        </Button>
        <Button
          disabled={!content.trim()}
          onClick={post}
          size="small"
          type="primary"
        >
          Post
        </Button>
      </ButtonGroup>
    </Entry>
  )
}

type CommentsPanelProps = {
  user: CommentUser
  showTitle?: boolean
  className?: string
}

const CommentsPanel = ({
  user,
  showTitle = false,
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
        {comments.length === 0 ? <Empty>No comments</Empty> : null}
        {sortBy(comments, c => c.from).map(comment => {
          const isActive = comment.id === activeId

          return (
            <CommentCard
              active={isActive}
              key={comment.id}
              label={comment.data.title || 'Comment'}
              onSelect={(): void => goTo(view, comment.from)}
            >
              {showTitle && comment.data.title ? (
                <strong>{comment.data.title}</strong>
              ) : null}
              {comment.data.conversation.map(entry => (
                <Entry key={entry.timestamp}>
                  <Meta>
                    {entry.displayName} ·{' '}
                    {new Date(entry.timestamp).toLocaleString()}
                  </Meta>
                  <div>{entry.content}</div>
                </Entry>
              ))}
              {isActive ? (
                <ReplyForm
                  comment={comment}
                  key={comment.data.conversation.length}
                  showTitle={showTitle}
                  user={user}
                />
              ) : null}
            </CommentCard>
          )
        })}
      </SlidingList>
    </Track>
  )
}

export default CommentsPanel
