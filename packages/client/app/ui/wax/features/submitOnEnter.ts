import { EditorState, Plugin } from 'prosemirror-state'

import { serialize, type WaxFeature } from '../editor'

type SubmitOnEnterOptions = {
  onSubmit: (html: string) => void
}

const inListItem = (state: EditorState): boolean => {
  const { from, to } = state.selection
  let found = false

  state.doc.nodesBetween(from, to, node => {
    if (node.type.name === 'list_item') found = true
    return !found
  })

  return found
}

const isEmpty = (state: EditorState): boolean => !state.doc.textContent.trim()

const submitOnEnterPlugin = ({ onSubmit }: SubmitOnEnterOptions): Plugin =>
  new Plugin({
    props: {
      handleKeyDown(view, event): boolean {
        if (event.key !== 'Enter' || event.shiftKey || event.isComposing)
          return false

        const { state } = view
        if (inListItem(state)) return false
        if (isEmpty(state)) return true

        onSubmit(serialize(state.schema, state.doc.content))

        view.updateState(
          EditorState.create({ schema: state.schema, plugins: state.plugins }),
        )

        view.dispatch(view.state.tr.setMeta('addToHistory', false))
        return true
      },
    },
  })

const submitOnEnter = (options: SubmitOnEnterOptions): WaxFeature => ({
  name: 'submitOnEnter',
  plugins: () => ({ submitOnEnter: submitOnEnterPlugin(options) }),
})

export default submitOnEnter
