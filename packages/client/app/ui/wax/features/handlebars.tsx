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
import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styled, { css } from 'styled-components'
import { grid, th } from '@coko/client'

import Badge from '../../shared/Badge'
import { keyedPlugins } from './helpers'
import { Overlay, useWax, type WaxFeature } from '../editor'

export type HandlebarsVariable = {
  value: string
  label: string
  form: string
  type: 'text' | 'link'
}

type HandlebarsOptions = {
  variables: () => HandlebarsVariable[]
}

const CLASS = 'handlebars'
const BRACKETS = { text: 2, link: 3 }

const handlebarsMark: MarkSpec = {
  attrs: {
    class: { default: CLASS },
  },
  inclusive: false,
  parseDOM: [
    {
      tag: `span.${CLASS}`,
      getAttrs: (dom: HTMLElement) => ({
        class: dom.getAttribute('class'),
      }),
    },
  ],
  toDOM: node => ['span', node.attrs, 0],
}

export const bracketsFor = (
  type: HandlebarsVariable['type'],
): [string, string] => {
  const length = BRACKETS[type] ?? 0
  return ['{'.repeat(length), '}'.repeat(length)]
}

export const variableText = (variable: HandlebarsVariable): string => {
  const [open, close] = bracketsFor(variable.type)
  return `${open} ${variable.value} ${close}`
}

type ActiveQuery = { range: FromTo; filter: string }

const activeQuery = (state: EditorState): ActiveQuery | null => {
  const current = autocompleteKey.getState(state) as
    | AutocompleteState
    | undefined

  if (!current?.active || current.type?.name !== 'handlebars') return null
  return { range: current.range, filter: current.filter }
}

const normalize = (value?: string): string => value?.trim().toLowerCase() ?? ''

const matches = (variable: HandlebarsVariable, filter: string): boolean => {
  const term = normalize(filter)
  const values = [variable.value, variable.label, variable.form].map(normalize)
  return values.some(value => value.startsWith(term)) && values[0] !== term
}

const suggestionsFor = (
  variables: HandlebarsVariable[],
  filter: string,
): HandlebarsVariable[] =>
  variables.filter(variable => matches(variable, filter))

type Highlight = { query: string; index: number }

const highlightKey = new PluginKey<Highlight>('handlebarsHighlight')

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

export const insertVariable =
  (range: FromTo, variable: HandlebarsVariable): Command =>
  (state, dispatch) => {
    const mark = state.schema.marks.handlebars_tag
    if (!mark) return false
    const text = variableText(variable)

    dispatch?.(
      state.tr
        .insertText(text, range.from, range.to)
        .addMark(
          range.from,
          range.from + text.length,
          mark.create({ class: `${CLASS} ${variable.form}-form` }),
        )
        .setMeta(autocompleteKey, { action: 'remove' })
        .scrollIntoView(),
    )
    return true
  }

const reducer =
  ({ variables }: HandlebarsOptions) =>
  (action: AutocompleteAction): boolean => {
    const { view } = action
    const query = activeQuery(view.state)
    if (!query) return false
    const suggestions = suggestionsFor(variables(), query.filter)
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
      return insertVariable(query.range, suggestions[index])(
        view.state,
        view.dispatch,
      )

    return false
  }

const Heading = styled.div`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
  padding: 0 ${grid(1)} ${grid(1)};
`

const Suggestions = styled.ul`
  list-style: none;
  margin: 0;
  max-height: ${grid(50)};
  min-width: ${grid(65)};
  overflow-y: auto;
  padding: 0;
`

const Suggestion = styled.li`
  align-items: center;
  border-radius: ${th('borderRadius')};
  cursor: pointer;
  display: flex;
  font-size: ${th('fontSizeBaseSmall')};
  gap: ${grid(4)};
  justify-content: space-between;
  padding: ${grid(1)} ${grid(2)};

  &[aria-selected='true'],
  &:hover {
    background: ${th('colorPrimaryVeryLight')};
  }
`

const SuggestionLabel = styled.span`
  display: flex;
  flex-direction: column;
  white-space: nowrap;

  small {
    color: ${th('colorTextMuted')};
  }
`

const labelFor = (variable: HandlebarsVariable): string => {
  if (variable.label.trim()) return variable.label.trim()
  const spaced = variable.value.split(/(?=[A-Z])/).join(' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

const VariablePicker = ({ variables }: HandlebarsOptions): ReactNode => {
  const { t } = useTranslation()
  const { view, state } = useWax()
  const list = useRef<HTMLUListElement>(null)
  const query = activeQuery(state)

  const suggestions = query ? suggestionsFor(variables(), query.filter) : []

  const index = query ? highlighted(state, query) : 0

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index])

  if (!view?.editable || !query || !suggestions.length) return null

  return (
    <Overlay
      from={query.range.from}
      label={t('waxEditor.handlebars.formVariables')}
      onDismiss={(): void => {
        closeAutocomplete(view)
      }}
      placement={['bottomLeft', 'topLeft']}
      to={query.range.to}
    >
      <Heading>{t('waxEditor.handlebars.formVariables')}</Heading>
      <Suggestions ref={list} role="listbox">
        {suggestions.map((variable, i) => (
          <Suggestion
            aria-label={`${labelFor(variable)} (${variable.form})`}
            aria-selected={i === index}
            key={variable.value}
            onMouseDown={(event): void => {
              event.preventDefault()
              insertVariable(query.range, variable)(view.state, view.dispatch)
            }}
            role="option"
          >
            <SuggestionLabel>
              <span>{labelFor(variable)}</span>
              <small>{variableText(variable)}</small>
            </SuggestionLabel>
            <Badge small>{variable.form}</Badge>
          </Suggestion>
        ))}
      </Suggestions>
    </Overlay>
  )
}

const styles = css`
  :where(&) span.${CLASS} {
    background-color: ${th('colorSecondary')};
    border-radius: ${th('borderRadius')};
    color: ${th('colorTextReverse')};
    padding: ${grid(0.5)} ${grid(1)};
  }
`

const handlebars = (options: HandlebarsOptions): WaxFeature => {
  const HandlebarsOverlay = (): ReactNode => (
    <VariablePicker variables={options.variables} />
  )

  return {
    name: 'handlebars',
    styles,
    marks: { handlebars_tag: handlebarsMark },
    overlay: HandlebarsOverlay,
    plugins: () => ({
      ...keyedPlugins(
        'autocomplete',
        autocomplete({
          reducer: reducer(options),
          triggers: [
            {
              name: 'handlebars',
              trigger: /(\{\{)$/,
              decorationAttrs: { class: CLASS },
            },
          ],
        }),
      ),
      handlebarsHighlight: highlightPlugin(),
    }),
  }
}

export default handlebars
