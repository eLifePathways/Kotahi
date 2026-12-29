import { EditorState, Plugin, PluginKey } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import { serialize, type WaxFeature } from '../editor'

type SubmitOnEnterOptions = {
  onSubmit: (html: string) => void
}

const submitKey = new PluginKey<SubmitOnEnterOptions>('submitOnEnter')

const inListItem = (state: EditorState): boolean => {
  const { from, to } = state.selection
  let found = false

  state.doc.nodesBetween(from, to, node => {
    if (node.type.name === 'list_item') found = true
    return !found
  })

  return found
}

export const isEmpty = (state: EditorState): boolean =>
  !state.doc.textContent.trim()

export const submit = (view: EditorView): void => {
  const { state } = view
  const options = submitKey.getState(state)
  if (!options || isEmpty(state)) return

  options.onSubmit(serialize(state.schema, state.doc.content))

  view.updateState(
    EditorState.create({ schema: state.schema, plugins: state.plugins }),
  )

  view.dispatch(view.state.tr.setMeta('addToHistory', false))
}

const submitOnEnterPlugin = (options: SubmitOnEnterOptions): Plugin =>
  new Plugin({
    key: submitKey,
    state: {
      init: (): SubmitOnEnterOptions => options,
      apply: (_, value): SubmitOnEnterOptions => value,
    },
    props: {
      handleKeyDown(view, event): boolean {
        if (event.key !== 'Enter' || event.shiftKey || event.isComposing)
          return false

        if (inListItem(view.state)) return false

        submit(view)
        return true
      },
    },
  })

const submitOnEnter = (options: SubmitOnEnterOptions): WaxFeature => ({
  name: 'submitOnEnter',
  plugins: () => ({ submitOnEnter: submitOnEnterPlugin(options) }),
})

export default submitOnEnter
