import type { ComponentType, ReactNode } from 'react'
import type { MarkSpec, NodeSpec, Schema } from 'prosemirror-model'
import type { InputRule } from 'prosemirror-inputrules'
import type { RuleSet } from 'styled-components'
import type {
  Command,
  EditorState,
  Plugin,
  Transaction,
} from 'prosemirror-state'

/**
 * `tracked` is true when the feature set includes track changes. Nodes that
 * can carry block-level tracking (paragraphs, headings, lists, figures...)
 * only get the tracking attributes then.
 */
export type NodeOptions = { tracked: boolean }

/**
 * A button in the bubble shown under a text selection. It's shown while `run`
 * can run on the current state.
 */
export type SelectionAction = {
  label: string
  icon: ReactNode
  title?: string
  color?: 'primary' | 'danger'
  run: Command
  focusEditor?: boolean
}

export type WaxFeature = {
  name: string
  marks?: Record<string, MarkSpec>
  nodes?:
    | Record<string, NodeSpec>
    | ((options: NodeOptions) => Record<string, NodeSpec>)
  shortcuts?:
    | Record<string, Command>
    | ((schema: Schema) => Record<string, Command>)
  plugins?: () => Record<string, Plugin>
  rules?: (schema: Schema) => InputRule[]
  /**
   * `main` is the main editor's state. It differs from `state` when the
   * transaction comes from a note editor.
   */
  transformTransaction?: (
    tr: Transaction,
    state: EditorState,
    main: EditorState,
  ) => Transaction
  sync?: Command
  styles?: RuleSet
  /** CSS counters the feature's styles use, reset on the editor root. */
  counters?: string[]
  overlay?: ComponentType
  selectionActions?: SelectionAction[]
  excludeFromNestedViews?: boolean
}

export type SchemaOrder = { nodes: string[]; marks: string[] }

export type FeatureSet = {
  features: WaxFeature[]
  schemaOrder?: SchemaOrder
}
