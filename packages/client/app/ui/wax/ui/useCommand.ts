import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import { useWax } from '../editor'

type CommandState = {
  view: EditorView | undefined
  enabled: boolean
  run: () => void
}

/**
 * Commands run on the active editor (the main editor or a focused note) unless
 * `target` is 'main', eg. for undo and redo, whose history lives in the main
 * editor.
 */
const useCommand = (
  command: Command,
  isEnabled?: (state: EditorState) => boolean,
  target: 'active' | 'main' = 'active',
): CommandState => {
  const wax = useWax()
  const { view, state } = target === 'main' ? wax : wax.active

  const enabled = isEnabled ? isEnabled(state) : command(state)

  const run = (): void => {
    if (!view || !enabled) return
    command(view.state, view.dispatch, view)
    view.focus()
  }

  return { view, enabled, run }
}

export default useCommand
