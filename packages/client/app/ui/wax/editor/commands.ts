import {
  joinUp as pmJoinUp,
  lift as pmLift,
  toggleMark as pmToggleMark,
  wrapIn as pmWrapIn,
} from 'prosemirror-commands'
import type { Attrs, MarkType, NodeType } from 'prosemirror-model'
import type { Command } from 'prosemirror-state'

const withMark =
  (name: string, build: (type: MarkType) => Command): Command =>
  (state, dispatch) => {
    const type = state.schema.marks[name]
    return type ? build(type)(state, dispatch) : false
  }

const withNode =
  (name: string, build: (type: NodeType) => Command): Command =>
  (state, dispatch) => {
    const type = state.schema.nodes[name]
    return type ? build(type)(state, dispatch) : false
  }

const setBlockTypeKeepingAttrs =
  (nodeType: NodeType, attrs: Attrs): Command =>
  (state, dispatch) => {
    const { tr } = state
    const { from, to } = state.selection

    state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isTextblock || node.hasMarkup(nodeType, attrs)) return
      let applicable = false

      if (node.type === nodeType) {
        applicable = true
      } else {
        const $pos = state.doc.resolve(pos)
        const index = $pos.index()
        applicable = $pos.parent.canReplaceWith(index, index + 1, nodeType)
      }

      if (applicable) {
        tr.setBlockType(from, to, nodeType, { ...node.attrs, ...attrs })
      }
    })

    if (!tr.steps.length) return false
    dispatch?.(tr.scrollIntoView())
    return true
  }

export const setBlockType = (name: string, attrs: Attrs = {}): Command =>
  withNode(name, type => setBlockTypeKeepingAttrs(type, attrs))

export const toggleMark = (name: string): Command =>
  withMark(name, type => pmToggleMark(type, null, { removeWhenPresent: false }))

const commandBuilders = {
  toggleMark,
  setBlockType,
  wrapIn: (name: string): Command => withNode(name, type => pmWrapIn(type)),
  lift: (): Command => pmLift,
  joinUp: (): Command => pmJoinUp,
}

export default commandBuilders
