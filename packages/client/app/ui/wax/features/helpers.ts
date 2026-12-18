import type { AttributeSpec, Attrs, NodeType } from 'prosemirror-model'
import type { EditorState, Plugin, Transaction } from 'prosemirror-state'
import { ReplaceStep, StepMap, type Mappable } from 'prosemirror-transform'

export const canInsert =
  (type: NodeType) =>
  (state: EditorState): boolean => {
    const { $from } = state.selection

    for (let d = $from.depth; d >= 0; d -= 1) {
      const index = $from.index(d)
      if ($from.node(d).canReplaceWith(index, index, type)) return true
    }

    return false
  }

export const keyedPlugins = (
  prefix: string,
  plugins: Plugin[],
): Record<string, Plugin> =>
  Object.fromEntries(plugins.map((plugin, i) => [`${prefix}-${i}`, plugin]))

const replacesWholeDoc = (tr: Transaction): boolean => {
  const [step] = tr.steps
  return (
    tr.steps.length === 1 &&
    step instanceof ReplaceStep &&
    step.from === 0 &&
    step.to === tr.before.content.size
  )
}

/**
 * Collaborative editing (y-prosemirror) and value syncing apply changes by
 * replacing the whole document, which maps every position to the start or
 * end. For those transactions, map through only the part that differs.
 */
export const positionMapping = (tr: Transaction): Mappable => {
  if (!replacesWholeDoc(tr)) return tr.mapping

  const before = tr.before.content
  const after = tr.doc.content
  const start = before.findDiffStart(after)
  if (start === null) return StepMap.empty

  let { a: endA, b: endB } = before.findDiffEnd(after) ?? {
    a: before.size,
    b: after.size,
  }

  const overlap = start - Math.min(endA, endB)

  if (overlap > 0) {
    endA += overlap
    endB += overlap
  }

  return new StepMap([start, endA - start, endB - start])
}

const parseStringArray = (value?: string): unknown[] => {
  if (!value) return []

  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const parseFormatList = (value?: string): string[] =>
  parseStringArray(value).filter((f): f is string => typeof f === 'string')

export const parseTracks = (value?: string): Record<string, unknown>[] =>
  parseStringArray(value).filter(
    (track): track is Record<string, unknown> =>
      !!track &&
      typeof track === 'object' &&
      'user' in track &&
      'username' in track &&
      'date' in track,
  )

export const trackedBlockAttrs: Record<string, AttributeSpec> = {
  id: { default: '' },
  track: { default: [] },
  group: { default: '' },
  viewid: { default: '' },
}

export const parseTrackedBlock = (dom: HTMLElement): Attrs => ({
  id: dom.dataset.id,
  track: parseTracks(dom.dataset.track),
  group: dom.dataset.group,
  viewid: dom.dataset.viewid,
})

export const trackedBlockDOM = (attrs: Attrs): Attrs =>
  attrs.track?.length
    ? {
        'data-id': attrs.id,
        'data-track': JSON.stringify(attrs.track),
        'data-group': attrs.group,
        'data-viewid': attrs.viewid,
      }
    : {}
