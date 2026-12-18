import { useContext, useMemo, useSyncExternalStore } from 'react'
import type { Command } from 'prosemirror-state'

import commandBuilders from './commands'
import { WaxContext, type WaxContextValue } from './context'
import { isMarkActive } from './marks'
import { isNodeActive } from './nodes'
import type { ActiveEditor, WaxSnapshot } from './store'

type Builders = typeof commandBuilders

type Runners = {
  [K in keyof Builders]: (...args: Parameters<Builders[K]>) => boolean
}

type Build = (...args: unknown[]) => Command

const runners = (run: (command: Command) => boolean): Runners =>
  Object.fromEntries(
    Object.entries(commandBuilders).map(([name, build]) => [
      name,
      (...args: unknown[]): boolean => run((build as Build)(...args)),
    ]),
  ) as Runners

/**
 * `view` and `state` are always the main editor's. `active` is the editor the
 * user is working in: the main editor, or a note editor while a note has
 * focus. `commands`, `can`, `isMarkActive` and `isNodeActive` act on `active`.
 */
type Wax = Omit<WaxSnapshot, 'active'> & {
  active: Partial<ActiveEditor> & { state: WaxSnapshot['state'] }
  commands: Runners
  can: Runners
  isMarkActive: (name: string) => boolean
  isNodeActive: (name: string) => boolean
  createNestedView: WaxContextValue['createNestedView']
  styles: WaxContextValue['styles']
}

const useWax = (): Wax => {
  const context = useContext(WaxContext)
  if (!context) throw new Error('useWax must be used inside a WaxProvider')
  const { store, createNestedView, styles } = context

  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  )

  return useMemo(() => {
    const active = snapshot.active ?? {
      view: snapshot.view,
      state: snapshot.state,
    }

    const { view, state } = active

    return {
      view: snapshot.view,
      state: snapshot.state,
      active,
      commands: runners(command => {
        if (!view) return false
        const done = command(view.state, view.dispatch, view)
        view.focus()
        return done
      }),
      can: runners(command => command(state)),
      isMarkActive: (name): boolean => isMarkActive(name)(state),
      isNodeActive: (name): boolean => isNodeActive(name)(state),
      createNestedView,
      styles,
    }
  }, [snapshot, createNestedView, styles])
}

export default useWax
