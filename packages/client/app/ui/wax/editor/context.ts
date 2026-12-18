import { createContext } from 'react'
import type { RuleSet } from 'styled-components'

import type { NestedView } from './bareNestedView'
import type { NestedViewOptions } from './nestedView'
import type { WaxStore } from './store'
import type { WaxFeature } from './types'

export type WaxContextValue = {
  store: WaxStore
  setMount: (element: HTMLElement | null) => void
  styles: RuleSet[]
  features: WaxFeature[]
  createNestedView: (options: NestedViewOptions) => NestedView
}

export const WaxContext = createContext<WaxContextValue | null>(null)
