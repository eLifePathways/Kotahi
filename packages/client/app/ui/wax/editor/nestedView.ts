import type { Schema } from 'prosemirror-model'
import type { Plugin } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import bareNestedView, {
  type BareNestedViewOptions,
  type NestedView,
} from './bareNestedView'
import { createNestedViewPlugins } from './plugins'
import type { WaxStore } from './store'
import type { WaxFeature } from './types'

export type NestedViewOptions = Pick<
  BareNestedViewOptions,
  'outer' | 'place' | 'node' | 'contentStart'
> & { plugins?: Plugin[] }

type EditorParts = {
  store: WaxStore
  features: WaxFeature[]
  schema: Schema
  nodeViews: Plugin
}

/**
 * A nested view that behaves like the editor it's nested in: same features
 * (except those excluded from nested views), same transforms, and it becomes
 * the active editor while focused.
 */
const nestedView =
  ({ store, features, schema, nodeViews }: EditorParts) =>
  ({ plugins = [], ...options }: NestedViewOptions): NestedView => {
    const isActive = (view: EditorView): boolean =>
      store.getSnapshot().active?.view === view

    const setActive = (view: EditorView): void =>
      store.setSnapshot({ active: { view, state: view.state } })

    const nested = bareNestedView({
      ...options,
      plugins: [
        nodeViews,
        ...createNestedViewPlugins({ features, schema }),
        ...plugins,
      ],
      transform: (tr, state) =>
        features.reduce(
          (next, feature) =>
            feature.transformTransaction
              ? feature.transformTransaction(next, state, options.outer.state)
              : next,
          tr,
        ),
      editable: () => options.outer.editable,
      onStateChange: view => {
        if (isActive(view)) setActive(view)
      },
      handleDOMEvents: {
        focus: (view): boolean => {
          setActive(view)
          return false
        },
      },
    })

    return {
      ...nested,
      destroy: (): void => {
        if (isActive(nested.view)) store.setSnapshot({ active: null })
        nested.destroy()
      },
    }
  }

export default nestedView
