import { dropCursor } from 'prosemirror-dropcursor'
import { gapCursor } from 'prosemirror-gapcursor'
import { history } from 'prosemirror-history'
import {
  ellipsis,
  emDash,
  inputRules,
  smartQuotes,
} from 'prosemirror-inputrules'
import type { Schema } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

import { blurredSelection } from './blurredSelection'
import { emptySelection } from './emptySelection'
import { selectionActionsFocus } from './SelectionActions'
import type { WaxFeature } from './types'
import createKeymap from './keymap'

const placeholderKey = new PluginKey('placeHolderText')

const placeholder = (content: string): Plugin =>
  new Plugin({
    key: placeholderKey,
    props: {
      decorations: (state): DecorationSet => {
        const decorations: Decoration[] = []

        state.doc.descendants((node, pos) => {
          if (
            node.type.isBlock &&
            node.childCount === 0 &&
            state.doc.content.childCount === 1
          ) {
            decorations.push(
              Decoration.node(pos, pos + node.nodeSize, {
                class: 'empty-node',
                'data-content': content,
              }),
            )
          }
        })

        return DecorationSet.create(state.doc, decorations)
      },
    },
  })

type PluginOptions = {
  features: WaxFeature[]
  schema: Schema
  placeholder: string
}

const featurePlugins = (features: WaxFeature[]): Plugin[] =>
  features.flatMap(feature =>
    feature.plugins ? Object.values(feature.plugins()) : [],
  )

const featureKeymap = (features: WaxFeature[], schema: Schema): Plugin =>
  createKeymap(
    features.flatMap(({ shortcuts }) =>
      typeof shortcuts === 'function' ? shortcuts(schema) : (shortcuts ?? []),
    ),
  )

const featureInputRules = (features: WaxFeature[], schema: Schema): Plugin =>
  inputRules({
    rules: [
      ...smartQuotes,
      emDash,
      ellipsis,
      ...features.flatMap(feature => feature.rules?.(schema) ?? []),
    ],
  })

const createPlugins = ({
  features,
  schema,
  placeholder: placeholderText,
}: PluginOptions): Plugin[] => [
  history(),
  dropCursor(),
  gapCursor(),
  placeholder(placeholderText),
  emptySelection(),
  blurredSelection(),
  selectionActionsFocus.plugin(),
  ...featurePlugins(features),
  featureKeymap(features, schema),
  featureInputRules(features, schema),
]

export const createNestedViewPlugins = ({
  features,
  schema,
}: Omit<PluginOptions, 'placeholder'>): Plugin[] => {
  const included = features.filter(feature => !feature.excludeFromNestedViews)

  return [
    dropCursor(),
    gapCursor(),
    emptySelection(),
    ...featurePlugins(included),
    featureKeymap(included, schema),
    featureInputRules(included, schema),
  ]
}

export default createPlugins
