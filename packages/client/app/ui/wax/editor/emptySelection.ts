import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { css } from 'styled-components'

const emptySelectionKey = new PluginKey('emptySelection')

export const emptySelection = (): Plugin =>
  new Plugin({
    key: emptySelectionKey,
    props: {
      decorations: (state): DecorationSet | null => {
        const { from, to, empty } = state.selection
        if (empty) return null

        const decorations: Decoration[] = []

        state.doc.nodesBetween(from, to, (node, pos) => {
          if (!node.isTextblock) return true

          if (node.content.size === 0 && from <= pos + 1 && pos + 1 <= to)
            decorations.push(
              Decoration.node(pos, pos + node.nodeSize, {
                class: 'empty-selected',
              }),
            )

          return false
        })

        return decorations.length
          ? DecorationSet.create(state.doc, decorations)
          : null
      },
    },
  })

export const emptySelectionStyles = css`
  :where(&) .empty-selected {
    background-clip: content-box;
    background-image: linear-gradient(Highlight, Highlight);
    background-origin: content-box;
    background-repeat: no-repeat;
    background-size: 0.5em 100%;
  }
`
