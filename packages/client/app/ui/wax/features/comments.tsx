import type { AttributeSpec, MarkSpec } from 'prosemirror-model'

import { sortBy } from 'lodash'
import {
  Plugin,
  PluginKey,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { uuid } from '@coko/client'
import { css } from 'styled-components'
import { Comment as CommentIcon } from '../../base/Icons'

import { positionMapping } from './helpers'
import type { SelectionAction, WaxFeature } from '../editor'

const commentMark = (showTitle: boolean): MarkSpec => {
  const comment: MarkSpec = {
    attrs: {
      class: { default: 'comment' },
      id: { default: '' },
      group: { default: '' },
      viewid: { default: '' },
      conversation: [] as AttributeSpec,
    },
    inclusive: false,
    excludes: '',
    parseDOM: [
      {
        tag: 'span.comment',
        getAttrs: (dom: HTMLElement): Record<string, unknown> => {
          const parsedDom: Record<string, unknown> = {
            class: dom.getAttribute('class'),
            id: dom.dataset.id,
            group: dom.dataset.group,
            viewid: dom.dataset.viewid,
            conversation: JSON.parse(dom.dataset.conversation),
          }

          if (showTitle) {
            parsedDom.title = dom.dataset.title
          }

          return parsedDom
        },
      },
    ],
    toDOM: mark => {
      const attrs: Record<string, unknown> = {
        class: mark.attrs.class,
        'data-id': mark.attrs.id,
        'data-conversation': JSON.stringify(mark.attrs.conversation),
        'data-viewid': mark.attrs.viewid,
        'data-group': mark.attrs.group,
      }

      if (showTitle) {
        attrs['data-title'] = mark.attrs.title
      }

      return ['span', attrs]
    },
  }

  if (showTitle) {
    comment.attrs.title = { default: '' }
  }

  return comment
}

export type CommentEntry = {
  content: string
  displayName: string
  userId: string
  timestamp: number
}

export type CommentData = {
  type: 'comment'
  pmFrom: number
  pmTo: number
  conversation: CommentEntry[]
  title: string
  group: string
  viewId: string
}

export type Comment = {
  id: string
  from: number
  to: number
  data: CommentData
}

type CommentsState = {
  comments: Comment[]
  enabled: boolean
  focused: boolean
  visible: boolean
}

type CommentAction =
  | { type: 'add'; comment: Comment }
  | { type: 'update'; id: string; data: Partial<CommentData> }
  | { type: 'delete'; id: string }
  | { type: 'enabled'; enabled: boolean }
  | { type: 'focus'; focused: boolean }
  | { type: 'visible'; visible: boolean }

export const commentsKey = new PluginKey<CommentsState>('comments')

export const commentsPanelClass = 'wax-comments-panel'

const isInCommentsPanel = (target: EventTarget | null): boolean =>
  target instanceof Element && !!target.closest(`.${commentsPanelClass}`)

const withRange = (comment: Comment, from: number, to: number): Comment => ({
  ...comment,
  from,
  to,
  data: { ...comment.data, pmFrom: from, pmTo: to },
})

const applyAction = (comments: Comment[], action: CommentAction): Comment[] => {
  if (
    action.type === 'enabled' ||
    action.type === 'focus' ||
    action.type === 'visible'
  )
    return comments
  if (action.type === 'add') return [...comments, action.comment]
  if (action.type === 'delete') return comments.filter(c => c.id !== action.id)

  return comments.map(c =>
    c.id === action.id ? { ...c, data: { ...c.data, ...action.data } } : c,
  )
}

const mapComments = (comments: Comment[], tr: Transaction): Comment[] => {
  const mapping = positionMapping(tr)

  return comments
    .map(c => withRange(c, mapping.map(c.from, 1), mapping.map(c.to, -1)))
    .filter(c => c.from < c.to)
}

export const getComments = (state: EditorState): Comment[] =>
  commentsKey.getState(state)?.comments ?? []

export const areCommentsEnabled = (state: EditorState): boolean =>
  !!commentsKey.getState(state)?.enabled

export const areCommentsVisible = (state: EditorState): boolean => {
  const current = commentsKey.getState(state)
  return !!current?.enabled && current.visible
}

export const getActiveComment = (state: EditorState): Comment | undefined => {
  const current = commentsKey.getState(state)
  if (!current?.focused || !areCommentsVisible(state)) return undefined
  const { from } = state.selection

  return sortBy(
    getComments(state).filter(c => from >= c.from && from < c.to),
    c => c.from,
  ).at(-1)
}

export const canAddComment = (state: EditorState): boolean => {
  const { from, to, empty } = state.selection
  if (empty || !areCommentsEnabled(state)) return false
  let allowed = true

  state.doc.nodesBetween(from, to, node => {
    if (['math_display', 'math_inline', 'image'].includes(node.type.name))
      allowed = false
  })

  return allowed
}

export const addComment =
  (group = 'main'): Command =>
  (state, dispatch) => {
    if (!canAddComment(state)) return false
    if (!dispatch) return true
    const { from, to } = state.selection

    const comment = withRange(
      {
        id: uuid(),
        from,
        to,
        data: {
          type: 'comment',
          pmFrom: from,
          pmTo: to,
          conversation: [],
          title: '',
          group,
          viewId: 'main',
        },
      },
      from,
      to,
    )

    dispatch(
      state.tr
        .setMeta(commentsKey, { type: 'add', comment })
        .setSelection(TextSelection.create(state.doc, from)),
    )
    return true
  }

export const setCommentsFocused =
  (focused: boolean): Command =>
  (state, dispatch) => {
    const current = commentsKey.getState(state)
    if (!current || current.focused === focused) return false
    dispatch?.(state.tr.setMeta(commentsKey, { type: 'focus', focused }))
    return true
  }

export const setCommentsEnabled =
  (enabled: boolean): Command =>
  (state, dispatch) => {
    const current = commentsKey.getState(state)
    if (!current || current.enabled === enabled) return false

    dispatch?.(
      state.tr
        .setMeta(commentsKey, { type: 'enabled', enabled })
        .setMeta('addToHistory', false),
    )
    return true
  }

export const setCommentsVisible =
  (visible: boolean): Command =>
  (state, dispatch) => {
    const current = commentsKey.getState(state)
    if (!current || current.visible === visible) return false

    dispatch?.(
      state.tr
        .setMeta(commentsKey, { type: 'visible', visible })
        .setMeta('addToHistory', false),
    )
    return true
  }

export const replyToComment =
  (id: string, entry: CommentEntry, title?: string): Command =>
  (state, dispatch) => {
    const comment = getComments(state).find(c => c.id === id)
    if (!comment) return false

    dispatch?.(
      state.tr.setMeta(commentsKey, {
        type: 'update',
        id,
        data: {
          conversation: [...comment.data.conversation, entry],
          title: title ?? comment.data.title,
        },
      }),
    )
    return true
  }

export const resolveComment =
  (id: string): Command =>
  (state, dispatch) => {
    if (!getComments(state).some(c => c.id === id)) return false
    dispatch?.(state.tr.setMeta(commentsKey, { type: 'delete', id }))
    return true
  }

type CommentsPluginOptions = {
  initialComments?: Comment[]
  enabled?: boolean
  onChange?: (comments: Comment[]) => void
}

const commentsPlugin = ({
  enabled: initiallyEnabled = true,
  initialComments = [],
  onChange,
}: CommentsPluginOptions): Plugin<CommentsState> =>
  new Plugin<CommentsState>({
    key: commentsKey,
    state: {
      init: (): CommentsState => ({
        comments: initialComments.map(c =>
          withRange(c, c.data.pmFrom ?? c.from, c.data.pmTo ?? c.to),
        ),
        enabled: initiallyEnabled,
        focused: false,
        visible: true,
      }),
      apply(tr, value): CommentsState {
        const action = tr.getMeta(commentsKey) as CommentAction | undefined
        let { comments, enabled, focused, visible } = value
        if (tr.docChanged) comments = mapComments(comments, tr)
        if (action) comments = applyAction(comments, action)
        if (action?.type === 'enabled') ({ enabled } = action)
        if (action?.type === 'focus') ({ focused } = action)
        if (action?.type === 'visible') ({ visible } = action)

        if (action?.type === 'add') {
          focused = true
          visible = true
        }

        return comments === value.comments &&
          enabled === value.enabled &&
          focused === value.focused &&
          visible === value.visible
          ? value
          : { comments, enabled, focused, visible }
      },
    },
    appendTransaction(_, oldState, newState): Transaction | null {
      const left = getActiveComment(oldState)
      if (!left || left.data.conversation.length > 0) return null
      if (getActiveComment(newState)?.id === left.id) return null
      if (!getComments(newState).some(c => c.id === left.id)) return null

      return newState.tr
        .setMeta(commentsKey, { type: 'delete', id: left.id })
        .setMeta('addToHistory', false)
    },
    props: {
      handleDOMEvents: {
        focus: (view): boolean => {
          setCommentsFocused(true)(view.state, view.dispatch)
          return false
        },
        blur: (view, event): boolean => {
          if (!isInCommentsPanel(event.relatedTarget))
            setCommentsFocused(false)(view.state, view.dispatch)
          return false
        },
      },
      decorations(state): DecorationSet {
        if (!areCommentsVisible(state)) return DecorationSet.empty
        const active = getActiveComment(state)

        return DecorationSet.create(
          state.doc,
          getComments(state).map(c =>
            Decoration.inline(
              c.from,
              c.to,
              {
                class:
                  c.id === active?.id ? 'comment active-comment' : 'comment',
                'data-id': c.id,
              },
              { id: c.id },
            ),
          ),
        )
      },
    },
    view: () => ({
      update(view, previous): void {
        const current = getComments(view.state)
        if (onChange && current !== getComments(previous)) onChange(current)
      },
    }),
  })

const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const commentAction: SelectionAction = {
  label: 'Comment',
  icon: <CommentIcon />,
  title: `Add comment (${isMac ? '⌥⌘M' : 'Ctrl+Alt+M'})`,
  run: addComment(),
}

type CommentsFeatureOptions = CommentsPluginOptions & { showTitle?: boolean }

const styles = css`
  :where(&) span.comment {
    background-color: color-mix(in srgb, #ffd666 35%, transparent);
    transition: background-color 0.15s ease;
  }

  :where(&) span.comment.active-comment {
    background-color: #ffd666;
  }
`

const comments = ({
  showTitle = false,
  ...options
}: CommentsFeatureOptions = {}): WaxFeature => ({
  name: 'comments',
  excludeFromNestedViews: true,
  styles,
  marks: { comment: commentMark(showTitle) },
  shortcuts: { 'Mod-Alt-m': addComment() },
  selectionActions: [commentAction],
  plugins: () => ({ comments: commentsPlugin(options) }),
  sync: setCommentsEnabled(options.enabled ?? true),
})

export default comments
