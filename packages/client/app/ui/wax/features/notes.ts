import { Fragment, type Node, type NodeSpec } from 'prosemirror-model'
import { Plugin, type Command, type EditorState } from 'prosemirror-state'
import type { NodeView } from 'prosemirror-view'
import { css } from 'styled-components'
import { grid, th, uuid } from '@coko/client'

import type { WaxFeature } from '../editor'

const footNoteNode: NodeSpec = {
  group: 'notes inline',
  content: 'inline*',
  inline: true,
  atom: true,
  attrs: {
    id: { default: '' },
  },
  toDOM: node => ['footnote', node.attrs, 0],
  parseDOM: [
    {
      tag: 'footnote',
      getAttrs(dom: HTMLElement): Record<string, unknown> {
        return {
          id: dom.getAttribute('id'),
        }
      },
    },
  ],
}

const isInsideNote = (state: EditorState): boolean => {
  const { $from } = state.selection

  for (let d = $from.depth; d >= 0; d -= 1)
    if ($from.node(d).type.name === 'footnote') return true

  return false
}

export const insertNote: Command = (state, dispatch) => {
  if (isInsideNote(state)) return false
  if (!dispatch) return true
  const { empty, $from, $to } = state.selection
  let content = Fragment.empty

  if (!empty && $from.sameParent($to) && $from.parent.inlineContent)
    content = $from.parent.content.cut($from.parentOffset, $to.parentOffset)

  const footnote = state.schema.nodes.footnote.create({ id: uuid() }, content)

  dispatch(state.tr.replaceSelectionWith(footnote))
  return true
}

export type Note = { id: string; pos: number; number: number; node: Node }

export const findNotes = (doc: Node): Note[] => {
  const result: Note[] = []

  doc.descendants((node, pos) => {
    if (node.type.name === 'footnote')
      result.push({ id: node.attrs.id, pos, number: result.length + 1, node })
  })

  return result
}

const footnoteMarker = (node: Node): NodeView => {
  const dom = document.createElement('footnote')
  dom.setAttribute('id', node.attrs.id)
  return { dom }
}

const styles = css`
  /* stylelint-disable selector-type-no-unknown, declaration-no-important */
  :where(&) {
    counter-reset: footnote !important;
  }

  :where(&) footnote {
    align-items: center;
    background: ${th('colorBorder')};
    border-radius: ${th('borderRadius')};
    color: ${th('colorTextReverse')};
    cursor: pointer;
    display: inline-flex;
    font-size: ${th('fontSizeBaseSmaller')};
    font-variant-numeric: lining-nums tabular-nums;
    font-weight: bold;
    height: 1.5em;
    justify-content: center;
    line-height: 1;
    margin: 0 ${grid(0.5)};
    min-width: 1.5em;
    padding: 0 ${grid(1)};
    vertical-align: text-top;
  }

  :where(&) footnote.ProseMirror-selectednode {
    outline: 2px solid ${th('colorPrimary')};
  }

  :where(&) footnote::after {
    content: counter(footnote);
    counter-increment: footnote;
  }
`

const notes: WaxFeature = {
  name: 'notes',
  styles,
  nodes: { footnote: footNoteNode },
  plugins: () => ({
    footnoteMarker: new Plugin({
      props: { nodeViews: { footnote: footnoteMarker } },
    }),
  }),
}

export default notes
