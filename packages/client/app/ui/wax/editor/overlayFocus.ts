import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

type FocusState = { focused: boolean; selecting: boolean }

export type OverlayFocus = {
  plugin: () => Plugin<FocusState>
  isReady: (state: EditorState) => boolean
}

const overlayFocus = (name: string, className: string): OverlayFocus => {
  const key = new PluginKey<FocusState>(name)

  const isOverlay = (target: EventTarget | null): boolean =>
    target instanceof Element && !!target.closest(`.${className}`)

  const update = (view: EditorView, change: Partial<FocusState>): void =>
    view.dispatch(view.state.tr.setMeta(key, change))

  const plugin = (): Plugin<FocusState> =>
    new Plugin<FocusState>({
      key,
      state: {
        init: (): FocusState => ({ focused: false, selecting: false }),
        apply: (tr, value): FocusState => {
          const change = tr.getMeta(key)
          return change ? { ...value, ...change } : value
        },
      },
      props: {
        handleDOMEvents: {
          focus: (view): boolean => {
            update(view, { focused: true })
            return false
          },
          blur: (view, event): boolean => {
            if (!isOverlay(event.relatedTarget))
              update(view, { focused: false })
            return false
          },
          mousedown: (view, event): boolean => {
            if (event.button === 0) update(view, { selecting: true })
            return false
          },
        },
      },
      view: (view): { destroy: () => void } => {
        const release = (): void => {
          if (key.getState(view.state)?.selecting)
            update(view, { selecting: false })
        }

        document.addEventListener('mouseup', release)

        return {
          destroy: (): void => document.removeEventListener('mouseup', release),
        }
      },
    })

  const isReady = (state: EditorState): boolean => {
    const value = key.getState(state)
    return !!value?.focused && !value.selecting
  }

  return { plugin, isReady }
}

export default overlayFocus
