import autocomplete, {
  ActionKind,
  closeAutocomplete,
  pluginKey as autocompleteKey,
  type AutocompleteAction,
  type AutocompleteState,
  type FromTo,
} from 'prosemirror-autocomplete'
import type { MarkSpec } from 'prosemirror-model'
import {
  Plugin,
  PluginKey,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styled, { css } from 'styled-components'
import { grid, th } from '@coko/client'

import { keyedPlugins } from './helpers'
import { Overlay, useWax, type WaxFeature } from '../editor'

export type MentionUser = { id: string; username: string }

type MentionOptions = {
  users: () => MentionUser[]
}

const MAX_SUGGESTIONS = 5

const mentionMark: MarkSpec = {
  attrs: {
    class: { default: 'mention-tag' },
    id: { default: '' },
  },
  inclusive: false,
  parseDOM: [
    {
      tag: 'span.mention-tag',
      getAttrs: (dom: HTMLElement) => ({
        class: dom.getAttribute('class'),
        id: dom.getAttribute('id'),
      }),
    },
  ],
  toDOM: node => ['span', node.attrs, 0],
}

type ActiveQuery = { range: FromTo; filter: string }

const activeQuery = (state: EditorState): ActiveQuery | null => {
  const current = autocompleteKey.getState(state) as
    | AutocompleteState
    | undefined

  if (!current?.active || current.type?.name !== 'mention') return null
  return { range: current.range, filter: current.filter }
}

const suggestionsFor = (
  users: MentionUser[],
  filter: string,
): MentionUser[] => {
  const term = filter.toLowerCase()

  return users
    .filter(user => user.username.toLowerCase().startsWith(term))
    .slice(0, MAX_SUGGESTIONS)
}

type Highlight = { query: string; index: number }

const highlightKey = new PluginKey<Highlight>('mentionHighlight')

const queryId = (query: ActiveQuery): string =>
  `${query.range.from}:${query.filter}`

const highlighted = (state: EditorState, query: ActiveQuery): number => {
  const highlight = highlightKey.getState(state)
  return highlight?.query === queryId(query) ? highlight.index : 0
}

const highlightPlugin = (): Plugin<Highlight> =>
  new Plugin<Highlight>({
    key: highlightKey,
    state: {
      init: (): Highlight => ({ query: '', index: 0 }),
      apply: (tr, value): Highlight => tr.getMeta(highlightKey) ?? value,
    },
  })

export const insertMention =
  (range: FromTo, user: MentionUser): Command =>
  (state, dispatch) => {
    const mark = state.schema.marks.mention_tag
    if (!mark) return false
    const text = `@${user.username}`

    dispatch?.(
      state.tr
        .insertText(`${text} `, range.from, range.to)
        .addMark(
          range.from,
          range.from + text.length,
          mark.create({ class: 'mention-tag', id: user.id }),
        )
        .setMeta(autocompleteKey, { action: 'remove' })
        .scrollIntoView(),
    )
    return true
  }

const reducer =
  ({ users }: MentionOptions) =>
  (action: AutocompleteAction): boolean => {
    const { view } = action
    const query = activeQuery(view.state)
    if (!query) return false
    const suggestions = suggestionsFor(users(), query.filter)
    if (!suggestions.length) return false
    const index = highlighted(view.state, query)

    if (action.kind === ActionKind.up || action.kind === ActionKind.down) {
      const step = action.kind === ActionKind.up ? -1 : 1
      const next = (index + step + suggestions.length) % suggestions.length

      view.dispatch(
        view.state.tr
          .setMeta(highlightKey, { query: queryId(query), index: next })
          .setMeta('addToHistory', false),
      )

      return true
    }

    if (action.kind === ActionKind.enter)
      return insertMention(query.range, suggestions[index])(
        view.state,
        view.dispatch,
      )

    return false
  }

const Suggestions = styled.ul`
  list-style: none;
  margin: 0;
  min-width: ${grid(40)};
  padding: 0;
`

const Suggestion = styled.li`
  border-radius: ${th('borderRadius')};
  cursor: pointer;
  font-size: ${th('fontSizeBaseSmall')};
  padding: ${grid(1)} ${grid(2)};

  &[aria-selected='true'],
  &:hover {
    background: ${th('colorPrimaryVeryLight')};
  }
`

const MentionPicker = ({ users }: MentionOptions): ReactNode => {
  const { t } = useTranslation()
  const { view, state } = useWax()
  const query = activeQuery(state)
  if (!view?.editable || !query) return null
  const suggestions = suggestionsFor(users(), query.filter)
  if (!suggestions.length) return null
  const index = highlighted(state, query)

  return (
    <Overlay
      from={query.range.from}
      label={t('waxEditor.mention.suggestions')}
      onDismiss={(): void => {
        closeAutocomplete(view)
      }}
      placement={['bottomLeft', 'topLeft']}
      to={query.range.to}
    >
      <Suggestions role="listbox">
        {suggestions.map((user, i) => (
          <Suggestion
            aria-selected={i === index}
            key={user.id}
            onMouseDown={(event): void => {
              event.preventDefault()
              insertMention(query.range, user)(view.state, view.dispatch)
            }}
            role="option"
          >
            @{user.username}
          </Suggestion>
        ))}
      </Suggestions>
    </Overlay>
  )
}

const styles = css`
  :where(&) span.mention-tag {
    background-color: ${th('colorPrimary')};
    border-radius: ${th('borderRadius')};
    color: ${th('color.white')};
    padding: ${grid(0.5)} ${grid(1)};
  }
`

const mention = (options: MentionOptions): WaxFeature => {
  const MentionOverlay = (): ReactNode => (
    <MentionPicker users={options.users} />
  )

  return {
    name: 'mention',
    styles,
    marks: { mention_tag: mentionMark },
    overlay: MentionOverlay,
    plugins: () => ({
      ...keyedPlugins(
        'autocomplete',
        autocomplete({
          reducer: reducer(options),
          triggers: [
            {
              name: 'mention',
              trigger: /(@)$/,
              decorationAttrs: { class: 'mention-tag' },
            },
          ],
        }),
      ),
      mentionHighlight: highlightPlugin(),
    }),
  }
}

export default mention
