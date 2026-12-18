import { Schema, type MarkSpec, type NodeSpec } from 'prosemirror-model'

import type { FeatureSet } from './types'

const baseNodes: Record<string, NodeSpec> = {
  doc: {
    content: 'block+',
  },
  text: {
    group: 'inline',
  },
  hard_break: {
    inline: true,
    group: 'inline',
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM: () => ['br'],
  },
  paragraph: {
    group: 'block',
    content: 'inline*',
    attrs: {
      class: { default: 'paragraph' },
    },
    parseDOM: [
      {
        tag: 'p.paragraph',
        getAttrs: (dom: HTMLElement) => ({ class: dom.getAttribute('class') }),
      },
    ],
    toDOM: node => ['p', node.attrs, 0],
  },
}

const sortSpecs = <T>(
  specs: Record<string, T>,
  order: string[],
  kind: string,
): Record<string, T> => {
  const unlisted = Object.keys(specs).filter(name => !order.includes(name))

  if (unlisted.length)
    throw new Error(`Schema order is missing ${kind}s: ${unlisted.join(', ')}`)

  return Object.fromEntries(
    order.filter(name => name in specs).map(name => [name, specs[name]]),
  )
}

const buildSchema = ({ features, schemaOrder }: FeatureSet): Schema => {
  const nodes: Record<string, NodeSpec> = { ...baseNodes }
  const marks: Record<string, MarkSpec> = {}
  const tracked = features.some(({ name }) => name === 'trackChanges')

  features.forEach(feature => {
    Object.assign(
      nodes,
      typeof feature.nodes === 'function'
        ? feature.nodes({ tracked })
        : feature.nodes,
    )
    Object.assign(marks, feature.marks)
  })

  return new Schema({
    nodes: schemaOrder ? sortSpecs(nodes, schemaOrder.nodes, 'node') : nodes,
    marks: schemaOrder ? sortSpecs(marks, schemaOrder.marks, 'mark') : marks,
  })
}

export default buildSchema
