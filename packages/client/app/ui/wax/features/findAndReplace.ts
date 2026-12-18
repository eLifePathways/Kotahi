import {
  Plugin,
  PluginKey,
  TextSelection,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import type { Node } from 'prosemirror-model'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { css } from 'styled-components'
import { th } from '@coko/client'

import type { WaxFeature } from '../editor'

export type Match = { from: number; to: number }

export type SearchQuery = { text: string; matchCase: boolean }

type SearchState = {
  query: SearchQuery
  matches: Match[]
  decorations: DecorationSet
}

export const findAndReplaceKey = new PluginKey<SearchState>(
  'findAndReplacePlugin',
)

export const setSearch =
  (query: SearchQuery): Command =>
  (state, dispatch) => {
    dispatch?.(
      state.tr.setMeta(findAndReplaceKey, query).setMeta('addToHistory', false),
    )
    return true
  }

export const getMatches = (state: EditorState): Match[] =>
  findAndReplaceKey.getState(state)?.matches ?? []

export const selectMatch =
  (index: number): Command =>
  (state, dispatch) => {
    const match = getMatches(state)[index]
    if (!match) return false

    dispatch?.(
      state.tr
        .setSelection(TextSelection.create(state.doc, match.from, match.to))
        .scrollIntoView(),
    )
    return true
  }

export const replaceMatch =
  (index: number, text: string): Command =>
  (state, dispatch) => {
    const match = getMatches(state)[index]
    if (!match) return false

    dispatch?.(state.tr.insertText(text, match.from, match.to))
    return true
  }

export const replaceAll =
  (text: string): Command =>
  (state, dispatch) => {
    const matches = getMatches(state)
    if (!matches.length) return false

    if (dispatch) {
      const { tr } = state
      ;[...matches]
        .reverse()
        .forEach(({ from, to }) => tr.insertText(text, from, to))
      dispatch(tr)
    }

    return true
  }

export const isCurrentMatch = (state: EditorState, match: Match): boolean =>
  state.selection.from === match.from && state.selection.to === match.to

export const searchResultClass = (current: boolean): string =>
  current ? 'search-result search-result-current' : 'search-result'

const skippedNodes = ['math_inline', 'math_display', 'reference']

const deleted = (node: Node): boolean =>
  node.marks.some(mark => mark.type.name === 'deletion') ||
  !!node.attrs.track?.some(
    (entry: { type: string }) => entry.type === 'deletion',
  )

const skipped = (node: Node): boolean =>
  skippedNodes.includes(node.type.name) || deleted(node)

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const findMatches = (doc: Node, query: SearchQuery): Match[] => {
  if (!query.text) return []

  const search = RegExp(
    escapeRegExp(query.text),
    query.matchCase ? 'gu' : 'gui',
  )
  const results: Match[] = []
  let text = ''
  let start = 0

  const searchText = (): void => {
    ;[...text.matchAll(search)].forEach(match => {
      results.push({
        from: start + match.index,
        to: start + match.index + match[0].length,
      })
    })
    text = ''
  }

  doc.descendants((node, pos) => {
    if (node.isText && !skipped(node)) {
      if (!text) start = pos
      text += node.text
      return false
    }

    searchText()
    return !skipped(node)
  })

  searchText()
  return results
}

const highlight = (match: Match, current: boolean): Decoration =>
  Decoration.inline(match.from, match.to, {
    class: searchResultClass(current),
  })

const highlights = (state: EditorState, matches: Match[]): DecorationSet =>
  DecorationSet.create(
    state.doc,
    matches.map(match => highlight(match, isCurrentMatch(state, match))),
  )

const moveCurrent = (
  decorations: DecorationSet,
  matches: Match[],
  before: EditorState,
  after: EditorState,
): DecorationSet => {
  const previous = matches.find(match => isCurrentMatch(before, match))
  const next = matches.find(match => isCurrentMatch(after, match))
  if (previous === next) return decorations

  const changed = [previous, next].filter(Boolean)

  const old = changed.flatMap(match =>
    decorations
      .find(match.from, match.to)
      .filter(deco => deco.from === match.from && deco.to === match.to),
  )

  return decorations.remove(old).add(
    after.doc,
    changed.map(match => highlight(match, match === next)),
  )
}

const findAndReplacePlugin = (): Plugin<SearchState> =>
  new Plugin<SearchState>({
    key: findAndReplaceKey,
    state: {
      init: (): SearchState => ({
        query: { text: '', matchCase: false },
        matches: [],
        decorations: DecorationSet.empty,
      }),
      apply(tr, prev, oldState, state): SearchState {
        const meta = tr.getMeta(findAndReplaceKey) as SearchQuery | undefined

        if (meta || tr.docChanged) {
          const query = meta ?? prev.query
          const matches = findMatches(state.doc, query)

          return { query, matches, decorations: highlights(state, matches) }
        }

        if (!tr.selectionSet) return prev

        return {
          ...prev,
          decorations: moveCurrent(
            prev.decorations,
            prev.matches,
            oldState,
            state,
          ),
        }
      },
    },
    props: {
      decorations: state => findAndReplaceKey.getState(state)?.decorations,
    },
  })

const styles = css`
  :where(&) span.search-result {
    background: color-mix(in srgb, ${th('colorWarning')} 35%, transparent);
  }

  :where(&) span.search-result-current {
    background: color-mix(in srgb, ${th('colorWarning')} 75%, transparent);
  }
`

const findAndReplace: WaxFeature = {
  name: 'findAndReplace',
  excludeFromNestedViews: true,
  styles,
  plugins: () => ({ findAndReplacePlugin: findAndReplacePlugin() }),
}

export default findAndReplace
