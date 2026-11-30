import type { MarkSpec, NodeSpec, Schema } from 'prosemirror-model'
import type { InputRule } from 'prosemirror-inputrules'
import type {
  Command,
  EditorState,
  Plugin,
  Transaction,
} from 'prosemirror-state'

export type WaxFeature = {
  name: string
  marks?: Record<string, MarkSpec>
  nodes?: Record<string, NodeSpec>
  shortcuts?: Record<string, Command>
  plugins?: () => Record<string, Plugin>
  rules?: (schema: Schema) => InputRule[]
  transformTransaction?: (tr: Transaction, state: EditorState) => Transaction
  sync?: Command
}

export type SchemaOrder = { nodes: string[]; marks: string[] }

export type FeatureSet = {
  features: WaxFeature[]
  schemaOrder?: SchemaOrder
}
