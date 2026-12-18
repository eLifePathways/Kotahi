import { redo, undo } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import type { Node } from 'prosemirror-model'
import {
  EditorState,
  type Command,
  type Plugin,
  type Transaction,
} from 'prosemirror-state'
import { StepMap } from 'prosemirror-transform'
import { EditorView, type EditorProps } from 'prosemirror-view'

/** Marks transactions whose features' transformTransaction already ran. */
export const TRANSFORMED = 'waxTransformed'

const FROM_OUTER = 'fromOuterEditor'

export type BareNestedViewOptions = {
  outer: EditorView
  place: ConstructorParameters<typeof EditorView>[0]
  node: Node
  contentStart: () => number | null
  plugins: Plugin[]
  transform?: (tr: Transaction, inner: EditorState) => Transaction
  editable?: () => boolean
  handleDOMEvents?: EditorProps['handleDOMEvents']
  onStateChange?: (view: EditorView) => void
}

export type NestedView = {
  view: EditorView
  sync: (node: Node) => void
  refresh: () => void
  destroy: () => void
}

const historyKeys = (outer: EditorView): Plugin => {
  const onOuter =
    (command: Command): Command =>
    (_, dispatch) =>
      command(outer.state, dispatch ? outer.dispatch : undefined)

  return keymap({
    'Mod-z': onOuter(undo),
    'Mod-y': onOuter(redo),
    'Shift-Mod-z': onOuter(redo),
  })
}

const bareNestedView = ({
  outer,
  place,
  node,
  contentStart,
  plugins,
  transform,
  editable,
  handleDOMEvents,
  onStateChange,
}: BareNestedViewOptions): NestedView => {
  const toOuter = (transactions: readonly Transaction[]): void => {
    const start = contentStart()
    if (start === null) return

    const tr = outer.state.tr
    const offset = StepMap.offset(start)

    transactions.forEach(t =>
      t.steps.forEach(step => {
        const mapped = step.map(offset)
        if (mapped) tr.step(mapped)
      }),
    )

    if (!tr.docChanged) return
    outer.dispatch(transform ? tr.setMeta(TRANSFORMED, true) : tr)
  }

  const view: EditorView = new EditorView(place, {
    state: EditorState.create({
      doc: node,
      plugins: [historyKeys(outer), ...plugins],
    }),
    editable,
    handleDOMEvents,
    dispatchTransaction(transaction): void {
      const fromOuter = !!transaction.getMeta(FROM_OUTER)

      const tr =
        fromOuter || !transform
          ? transaction
          : transform(transaction, view.state)

      const { state, transactions } = view.state.applyTransaction(tr)
      view.updateState(state)
      onStateChange?.(view)

      if (!fromOuter) toOuter(transactions)
    },
  })

  const sync = (next: Node): void => {
    const { doc } = view.state
    const start = next.content.findDiffStart(doc.content)
    if (start == null) return

    const end = next.content.findDiffEnd(doc.content)
    if (!end) return

    let { a: endNext, b: endDoc } = end
    const overlap = start - Math.min(endNext, endDoc)

    if (overlap > 0) {
      endNext += overlap
      endDoc += overlap
    }

    view.dispatch(
      view.state.tr
        .replace(start, endDoc, next.slice(start, endNext))
        .setMeta(FROM_OUTER, true),
    )
  }

  const refresh = (): void =>
    view.dispatch(view.state.tr.setMeta(FROM_OUTER, true))

  return { view, sync, refresh, destroy: () => view.destroy() }
}

export default bareNestedView
