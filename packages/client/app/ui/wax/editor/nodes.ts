import type { EditorState } from 'prosemirror-state'

export const isNodeActive =
  (name: string) =>
  (state: EditorState): boolean => {
    const type = state.schema.nodes[name]
    if (!type) return false

    const { from, to } = state.selection
    let active = false

    state.doc.nodesBetween(from, to, node => {
      if (node.type === type) active = true
      return !active
    })

    return active
  }
