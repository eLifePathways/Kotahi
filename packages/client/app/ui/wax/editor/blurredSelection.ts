import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
} from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { css } from 'styled-components'

const blurredSelectionKey = new PluginKey<boolean>('blurredSelection')

const decorate = (state: EditorState): DecorationSet | null => {
  const { selection } = state
  if (blurredSelectionKey.getState(state)) return null
  if (!(selection instanceof TextSelection) || selection.empty) return null

  return DecorationSet.create(state.doc, [
    Decoration.inline(selection.from, selection.to, {
      class: 'blurred-selection',
    }),
  ])
}

export const blurredSelection = (): Plugin<boolean> =>
  new Plugin<boolean>({
    key: blurredSelectionKey,
    state: {
      init: (): boolean => false,
      apply: (tr, focused): boolean => {
        const change = tr.getMeta(blurredSelectionKey) as boolean | undefined
        return change ?? focused
      },
    },
    props: {
      decorations: decorate,
      handleDOMEvents: {
        focus: (view): boolean => {
          view.dispatch(view.state.tr.setMeta(blurredSelectionKey, true))
          return false
        },
        blur: (view): boolean => {
          view.dispatch(view.state.tr.setMeta(blurredSelectionKey, false))
          return false
        },
      },
    },
  })

export const blurredSelectionStyles = css`
  :where(&) .blurred-selection {
    background-color: color-mix(in srgb, currentcolor 15%, transparent);
  }
`
