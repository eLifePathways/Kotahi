import type { EditorState } from 'prosemirror-state'

export const isMarkActive =
  (name: string) =>
  (state: EditorState): boolean => {
    const type = state.schema.marks[name]
    if (!type) return false

    const { from, to, empty, $from } = state.selection

    return empty
      ? !!type.isInSet(state.storedMarks || $from.marks())
      : state.doc.rangeHasMark(from, to, type)
  }
