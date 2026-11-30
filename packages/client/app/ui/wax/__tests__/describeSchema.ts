import {
  DOMSerializer,
  type AttributeSpec,
  type DOMOutputSpec,
  type MarkSpec,
  type NodeSpec,
  type Schema,
} from 'prosemirror-model'

type Described = Record<string, unknown>

type SchemaDescription = {
  topNode: string
  nodes: Described[]
  marks: Described[]
}

const REQUIRED = '<required>'

const describeValue = (value: unknown): unknown => {
  if (typeof value === 'function') return '[function]'
  if (Array.isArray(value)) return value.map(describeValue)

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, describeValue(v)]),
    )
  }

  return value
}

const describeAttrs = (
  attrs: Record<string, AttributeSpec> | undefined,
): Described =>
  Object.fromEntries(
    Object.entries(attrs || {}).map(([name, spec]) => [
      name,
      spec && 'default' in spec ? describeValue(spec.default) : REQUIRED,
    ]),
  )

const sampleAttrs = (
  attrs: Record<string, AttributeSpec> | undefined,
): Described =>
  Object.fromEntries(
    Object.entries(attrs || {}).map(([name, spec]) => [
      name,
      spec && 'default' in spec ? spec.default : REQUIRED,
    ]),
  )

const renderToDOM = (render: () => DOMOutputSpec): string => {
  try {
    const { dom } = DOMSerializer.renderSpec(document, render())
    return (dom as HTMLElement).outerHTML ?? dom.textContent
  } catch (e) {
    return `[toDOM threw: ${e.message}]`
  }
}

const nodeDefaults: Described = {
  atom: false,
  code: false,
  content: '',
  defining: false,
  definingAsContext: false,
  definingForContent: false,
  draggable: false,
  group: '',
  inline: false,
  isolating: false,
  selectable: true,
}

const markDefaults: Described = {
  code: false,
  group: '',
  inclusive: true,
  spanning: true,
}

const ignoredMarkFields = ['content', 'draggable', 'excludes', 'inline']

const describeParseRule = (rule: Described): Described =>
  Object.fromEntries(
    Object.entries(rule)
      .sort(([a], [b]) => a.localeCompare(b))
      .filter(([key]) => key !== 'getAttrs')
      .map(([key, value]) => [key, describeValue(value)]),
  )

const describeSpec = (
  spec: NodeSpec | MarkSpec,
  kind: 'node' | 'mark',
  renderedToDOM: string | undefined,
): Described => {
  const defaults = kind === 'node' ? nodeDefaults : markDefaults
  const out: Described = {}

  Object.keys(spec)
    .sort()
    .forEach(key => {
      const value = spec[key]
      if (value === undefined) return
      if (kind === 'mark' && ignoredMarkFields.includes(key)) return
      if (key in defaults && defaults[key] === value) return

      if (key === 'toDOM') out.toDOM = renderedToDOM
      else if (key === 'attrs') {
        const attrs = describeAttrs(spec.attrs)
        if (Object.keys(attrs).length) out.attrs = attrs
      } else if (key === 'parseDOM')
        out.parseDOM = (value as Described[]).map(describeParseRule)
      else out[key] = describeValue(value)
    })

  return out
}

const describeSchema = (schema: Schema): SchemaDescription => {
  const nodes: Described[] = []
  const marks: Described[] = []

  schema.spec.nodes.forEach((name, spec) => {
    const type = schema.nodes[name]

    const rendered = spec.toDOM
      ? renderToDOM(() => spec.toDOM(type.create(sampleAttrs(spec.attrs))))
      : undefined

    nodes.push({ name, ...describeSpec(spec, 'node', rendered) })
  })

  schema.spec.marks.forEach((name, spec) => {
    const type = schema.marks[name]

    const rendered = spec.toDOM
      ? renderToDOM(() =>
          spec.toDOM(type.create(sampleAttrs(spec.attrs)), true),
        )
      : undefined

    marks.push({
      name,
      ...describeSpec(spec, 'mark', rendered),
      excludes: Object.values(schema.marks)
        .filter(other => type.excludes(other))
        .map(other => other.name),
    })
  })

  return { topNode: schema.topNodeType.name, nodes, marks }
}

export default describeSchema
