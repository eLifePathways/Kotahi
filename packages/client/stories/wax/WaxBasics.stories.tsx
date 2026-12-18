import { useMemo, useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { Checkbox } from 'antd'
import { grid, th } from '@coko/client'
import { selectAll, toggleMark } from 'prosemirror-commands'
import {
  isHistoryTransaction,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from 'prosemirror-history'
import { InputRule } from 'prosemirror-inputrules'
import {
  DOMSerializer,
  type MarkSpec,
  type Node,
  type NodeSpec,
} from 'prosemirror-model'
import {
  Plugin,
  PluginKey,
  type Command,
  type Transaction,
} from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

import preview from '../../.storybook/preview'
import Button from '../../app/ui/shared/Button'
import {
  WaxProvider,
  WaxSurface,
  useWax,
  type FeatureSet,
  type NodeViewProps,
  type WaxFeature,
} from '../../app/ui/wax/editor'

// #region styled
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};
  max-width: 720px;
`

const Columns = styled.div`
  display: grid;
  gap: ${grid(2)};
  grid-template-columns: 1fr 1fr;
  max-width: 1080px;
`

const Bar = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${grid(1)};
`

const Surface = styled(WaxSurface)`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  min-height: 160px;
  padding: ${grid(2)};

  &.highlighted {
    background: ${th('colorBackgroundHue')};
  }

  .todo {
    background: ${th('colorWarningLight')};
    outline: 1px solid ${th('colorWarning')};
  }

  /* stylelint-disable-next-line selector-class-pattern */
  .node-view-counter.ProseMirror-selectednode {
    outline: none;
  }

  hr {
    background: linear-gradient(${th('colorBorder')}, ${th('colorBorder')})
      center / 100% 2px no-repeat;
    border: none;
    cursor: grab;
    height: ${grid(4)};
    margin: ${grid(1)} 0;
  }
`

const InfoSection = styled.div`
  background-color: lightyellow;
  border: 2px solid black;
  border-radius: 3px;
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  padding: 16px;
`

const InfoHeader = styled.div`
  border-bottom: 1px solid black;
  font-weight: bold;
  margin-bottom: 6px;
`

const Status = styled.div`
  color: ${th('colorTextPlaceholder')};
  font-size: ${th('fontSizeBaseSmall')};
`

const Output = styled.pre`
  background: ${th('colorBackgroundHue')};
  border-radius: ${th('borderRadius')};
  font-size: ${th('fontSizeBaseSmall')};
  margin: 0;
  overflow-wrap: anywhere;
  padding: ${grid(2)};
  white-space: pre-wrap;
`

const Chip = styled.span<{ $selected: boolean }>`
  align-items: center;
  background: ${th('colorPrimary')};
  border-radius: ${th('borderRadius')};
  color: ${th('colorTextReverse')};
  display: inline-flex;
  outline: ${({ $selected }): string =>
    $selected ? '2px solid black' : 'none'};
  padding: 0 ${grid(1)};
  user-select: none;

  button {
    margin-left: ${grid(1)};
  }
`
// #endregion styled

// #region info helpers
const Info = ({ children }: { children: ReactNode }): ReactNode => (
  <InfoSection>
    <InfoHeader>For story display purposes only:</InfoHeader>
    {children}
  </InfoSection>
)

const CharacterCount = (): ReactNode => {
  const characters = useWax().state.doc.textContent.length

  return <Status>{characters} characters</Status>
}

const SelectionInfo = (): ReactNode => {
  const { from, to } = useWax().state.selection

  return (
    <Status>
      Selection {from}–{to}
    </Status>
  )
}

const HistoryInfo = (): ReactNode => {
  const { state } = useWax()

  return (
    <Status>
      Undo steps: {undoDepth(state)}, redo steps: {redoDepth(state)}
    </Status>
  )
}

const SchemaInfo = (): ReactNode => {
  const { schema } = useWax().state

  return (
    <Status>
      Nodes: {Object.keys(schema.nodes).join(', ')}
      <br />
      Marks: {Object.keys(schema.marks).join(', ') || 'none'}
    </Status>
  )
}

const toHtml = (doc: Node): string => {
  const container = document.createElement('div')

  container.appendChild(
    DOMSerializer.fromSchema(doc.type.schema).serializeFragment(doc.content),
  )

  return container.innerHTML
}

const DocumentHtml = (): ReactNode => {
  const { doc } = useWax().state

  return <Output>{toHtml(doc)}</Output>
}
// #endregion info helpers

// #region demo features
const emptyFeatureSet: FeatureSet = { features: [] }

const dividerNode: NodeSpec = {
  group: 'block',
  atom: true,
  draggable: true,
  parseDOM: [{ tag: 'hr' }],
  toDOM: () => ['hr'],
}

const highlightMark: MarkSpec = {
  parseDOM: [{ tag: 'mark' }],
  toDOM: () => ['mark', 0],
}

const insertDivider: Command = (state, dispatch) => {
  dispatch?.(
    state.tr
      .replaceSelectionWith(state.schema.nodes.divider.create())
      .scrollIntoView(),
  )

  return true
}

const toggleHighlight: Command = (state, dispatch) =>
  toggleMark(state.schema.marks.highlight)(state, dispatch)

const todoPlugin = (): Plugin =>
  new Plugin({
    props: {
      decorations: (state): DecorationSet => {
        const decorations: Decoration[] = []

        state.doc.descendants((node, pos) => {
          if (!node.isText) return

          Array.from(node.text.matchAll(/TODO/g)).forEach(match => {
            const from = pos + match.index

            decorations.push(
              Decoration.inline(from, from + match[0].length, {
                class: 'todo',
              }),
            )
          })
        })

        return DecorationSet.create(state.doc, decorations)
      },
    },
  })

const demoFeature: WaxFeature = {
  name: 'demo',
  nodes: { divider: dividerNode },
  marks: { highlight: highlightMark },
  shortcuts: { 'Mod-Shift-h': toggleHighlight, 'Mod-Enter': insertDivider },
  plugins: () => ({ todo: todoPlugin() }),
  rules: schema => [
    new InputRule(/^---$/, (state, _match, start, end) =>
      state.tr.replaceRangeWith(start, end, schema.nodes.divider.create()),
    ),
  ],
}

const demoFeatureSet: FeatureSet = {
  features: [demoFeature],
  schemaOrder: {
    nodes: ['doc', 'text', 'hard_break', 'paragraph', 'divider'],
    marks: ['highlight'],
  },
}

const shoutKey = new PluginKey<boolean>('shout')

const uppercaseChanges = (tr: Transaction): Transaction => {
  const replacements: { from: number; to: number; node: Node }[] = []

  tr.mapping.maps.forEach((map, index) => {
    const rest = tr.mapping.slice(index + 1)

    map.forEach((_oldFrom, _oldTo, newFrom, newTo) => {
      const from = rest.map(newFrom)
      const to = rest.map(newTo)

      tr.doc.nodesBetween(from, to, (node, pos) => {
        if (!node.isText) return
        const start = Math.max(from, pos)
        const end = Math.min(to, pos + node.nodeSize)
        const text = node.text.slice(start - pos, end - pos)
        const upper = text.toUpperCase()

        if (upper !== text)
          replacements.push({
            from: start,
            to: end,
            node: tr.doc.type.schema.text(upper, node.marks),
          })
      })
    })
  })

  replacements
    .reverse()
    .forEach(({ from, to, node }) => tr.replaceWith(from, to, node))

  return tr
}

const shout = (enabled: boolean): WaxFeature => ({
  name: 'shout',
  plugins: () => ({
    shout: new Plugin<boolean>({
      key: shoutKey,
      state: {
        init: (): boolean => enabled,
        apply: (tr, value): boolean => tr.getMeta(shoutKey) ?? value,
      },
    }),
  }),
  sync: (state, dispatch): boolean => {
    if (shoutKey.getState(state) === enabled) return false
    dispatch?.(state.tr.setMeta(shoutKey, enabled))
    return true
  },
  transformTransaction: (tr, state) =>
    shoutKey.getState(state) && tr.docChanged && !isHistoryTransaction(tr)
      ? uppercaseChanges(tr)
      : tr,
})

const counterNode: NodeSpec = {
  group: 'inline',
  inline: true,
  atom: true,
  attrs: { count: { default: 0 } },
  parseDOM: [
    {
      tag: 'span.counter',
      getAttrs: (dom: HTMLElement): { count: number } => ({
        count: Number(dom.dataset.count) || 0,
      }),
    },
  ],
  toDOM: node => [
    'span',
    { class: 'counter', 'data-count': node.attrs.count },
    String(node.attrs.count),
  ],
}

const counterFeatureSet: FeatureSet = {
  features: [{ name: 'counter', nodes: { counter: counterNode } }],
}

const Counter = ({
  node,
  view,
  getPos,
  selected,
}: NodeViewProps): ReactNode => {
  const increment = (): void => {
    const pos = getPos()
    if (pos === undefined) return

    view.dispatch(
      view.state.tr.setNodeMarkup(pos, undefined, {
        count: node.attrs.count + 1,
      }),
    )
  }

  return (
    <Chip $selected={selected}>
      {node.attrs.count}
      <button
        onClick={increment}
        onMouseDown={(e): void => e.preventDefault()}
        type="button"
      >
        +1
      </button>
    </Chip>
  )
}

const counterNodeViews = { counter: Counter }
// #endregion demo features

// #region story components
type PlainEditorProps = {
  value?: string
  placeholder?: string
}

const PlainEditor = ({ value, placeholder }: PlainEditorProps): ReactNode => {
  const [saved, setSaved] = useState(value ?? '')

  return (
    <WaxProvider
      featureSet={emptyFeatureSet}
      onChange={setSaved}
      placeholder={placeholder}
      value={value}
    >
      <Wrapper>
        <Surface />
        <Info>
          <CharacterCount />
          <SelectionInfo />
          <Output>{saved}</Output>
        </Info>
      </Wrapper>
    </WaxProvider>
  )
}

const documents = {
  first: '<p>The first document.</p>',
  second: '<p>A second document, loaded from outside the editor.</p>',
}

const ControlledValueDemo = (): ReactNode => {
  const [value, setValue] = useState(documents.first)
  const [changes, setChanges] = useState(0)

  const handleChange = (html: string): void => {
    setValue(html)
    setChanges(count => count + 1)
  }

  return (
    <WaxProvider
      featureSet={emptyFeatureSet}
      onChange={handleChange}
      value={value}
    >
      <Wrapper>
        <Bar>
          <Button onClick={(): void => setValue(documents.first)} size="small">
            Load first document
          </Button>
          <Button onClick={(): void => setValue(documents.second)} size="small">
            Load second document
          </Button>
        </Bar>
        <Surface />
        <Info>
          <Status>onChange calls: {changes}</Status>
          <HistoryInfo />
          <Output>{value}</Output>
        </Info>
      </Wrapper>
    </WaxProvider>
  )
}

const SurfaceOptionsDemo = (): ReactNode => {
  const [readonly, setReadonly] = useState(false)
  const [spellCheck, setSpellCheck] = useState(false)
  const [highlighted, setHighlighted] = useState(false)

  return (
    <WaxProvider
      featureSet={emptyFeatureSet}
      value="<p>Toggle the options and keep typing. Speling mistakes are underlined when spellcheck is on.</p>"
    >
      <Wrapper>
        <Bar>
          <Checkbox
            checked={readonly}
            onChange={(e): void => setReadonly(e.target.checked)}
          >
            readonly
          </Checkbox>
          <Checkbox
            checked={spellCheck}
            onChange={(e): void => setSpellCheck(e.target.checked)}
          >
            spellCheck
          </Checkbox>
          <Checkbox
            checked={highlighted}
            onChange={(e): void => setHighlighted(e.target.checked)}
          >
            className=&quot;highlighted&quot;
          </Checkbox>
        </Bar>
        <Surface
          className={highlighted ? 'highlighted' : undefined}
          readonly={readonly}
          spellCheck={spellCheck}
        />
      </Wrapper>
    </WaxProvider>
  )
}

const FocusOnMountDemo = (): ReactNode => {
  const [mountCount, setMountCount] = useState(0)

  return (
    <Wrapper>
      <Bar>
        <Button
          onClick={(): void => setMountCount(count => count + 1)}
          size="small"
        >
          Remount editor
        </Button>
      </Bar>
      <WaxProvider
        featureSet={emptyFeatureSet}
        key={mountCount}
        value="<p>The caret is placed here as soon as the editor mounts.</p>"
      >
        <Surface focusOnMount />
      </WaxProvider>
    </Wrapper>
  )
}

const shortcuts = [
  ['Mod-z', 'Undo'],
  ['Shift-Mod-z, Mod-y', 'Redo'],
  ['Shift-Enter', 'Line break'],
  ['Enter', 'New paragraph'],
  ['Backspace / Delete', 'Join with the previous / next paragraph'],
  ['Mod-a', 'Select all'],
  ['" and \'', 'Typed as smart quotes'],
  ['--', 'Typed as an em dash'],
  ['...', 'Typed as an ellipsis'],
]

const Controls = (): ReactNode => {
  const { view, state } = useWax()
  if (!view) return null

  const run = (command: Command): void => {
    command(view.state, view.dispatch)
    view.focus()
  }

  const insertTime = (): void => {
    view.dispatch(view.state.tr.insertText(new Date().toLocaleTimeString()))
    view.focus()
  }

  return (
    <Bar>
      <Button
        disabled={!undo(state)}
        onClick={(): void => run(undo)}
        size="small"
      >
        Undo
      </Button>
      <Button
        disabled={!redo(state)}
        onClick={(): void => run(redo)}
        size="small"
      >
        Redo
      </Button>
      <Button onClick={(): void => run(selectAll)} size="small">
        Select all
      </Button>
      <Button onClick={insertTime} size="small">
        Insert current time
      </Button>
    </Bar>
  )
}

const SurfaceLifecycleDemo = (): ReactNode => {
  const [visible, setVisible] = useState(true)

  return (
    <WaxProvider
      featureSet={emptyFeatureSet}
      value="<p>Type something, hide the surface and show it again.</p>"
    >
      <Wrapper>
        <Checkbox
          checked={visible}
          onChange={(e): void => setVisible(e.target.checked)}
        >
          Show surface
        </Checkbox>
        {visible ? <Surface /> : null}
        <Info>
          <CharacterCount />
          <HistoryInfo />
        </Info>
      </Wrapper>
    </WaxProvider>
  )
}

const FeatureConfigDemo = (): ReactNode => {
  const [enabled, setEnabled] = useState(false)

  const featureSet = useMemo<FeatureSet>(
    () => ({ features: [shout(enabled)] }),
    [enabled],
  )

  return (
    <WaxProvider
      featureSet={featureSet}
      value="<p>Turn shouting on and type here.</p>"
    >
      <Wrapper>
        <Checkbox
          checked={enabled}
          onChange={(e): void => setEnabled(e.target.checked)}
        >
          Shout
        </Checkbox>
        <Surface />
      </Wrapper>
    </WaxProvider>
  )
}

const ChangingFeaturesDemo = (): ReactNode => {
  const [withDemo, setWithDemo] = useState(true)

  return (
    <Wrapper>
      <Checkbox
        checked={withDemo}
        onChange={(e): void => setWithDemo(e.target.checked)}
      >
        Include the demo feature
      </Checkbox>
      <WaxProvider
        featureSet={withDemo ? demoFeatureSet : emptyFeatureSet}
        key={String(withDemo)}
        value="<p>Some <mark>highlighted</mark> text.</p><hr><p>After a divider.</p>"
      >
        <Surface />
        <Info>
          <SchemaInfo />
          <DocumentHtml />
        </Info>
      </WaxProvider>
    </Wrapper>
  )
}
// #endregion story components

const meta = preview.meta({
  component: PlainEditor,
})

/**
 * In its simplest form, all you need is a `WaxSurface` wrapped in a
 * `WaxProvider`, with a feature set. This one has no features at all.
 */
export const Base = meta.story({
  args: {
    value: '<p>A plain editing surface. Type here.</p>',
  },
})

/**
 * Without features, the schema only has `doc`, `paragraph`, `text` and
 * `hard_break`. Anything else in the incoming HTML is dropped when parsed:
 * the headings and the list become paragraphs, and the inline formatting and
 * unknown tags are removed. The output shows the document as it is now.
 */
export const BaseSchema = meta.story({
  args: {
    value:
      '<h1>A heading</h1><p>Some <strong>bold</strong> and <em>italic</em> text,<br>a line break and <span style="color: red">a styled span</span>.</p><ul><li>A list item</li></ul><custom-tag>An unknown tag</custom-tag>',
  },
  render: ({ value }) => (
    <WaxProvider featureSet={emptyFeatureSet} value={value}>
      <Wrapper>
        <Surface />
        <Info>
          <SchemaInfo />
          <DocumentHtml />
        </Info>
      </Wrapper>
    </WaxProvider>
  ),
})

/**
 * `value` is controlled, like an `<input>`. Edits come out through `onChange`
 * as HTML, and the caller keeps its copy of the value current.
 *
 * Loading a document from outside replaces the whole content: it does not call
 * `onChange` and does not add an undo step.
 */
export const ControlledValue = meta.story({
  render: () => <ControlledValueDemo />,
})

/**
 * HTML is parsed in a separate, inert document, so nothing in it runs while it
 * is being read. The image below has an `onerror` handler that would show an
 * alert if it ran. (The image itself is dropped too, as the base schema has no
 * images.)
 */
export const SafeParsing = meta.story({
  args: {
    value:
      '<p>The image below would show an alert if its handler ran.</p><img src="x" onerror="alert(\'This should never run\')">',
  },
  render: ({ value }) => (
    <WaxProvider featureSet={emptyFeatureSet} value={value}>
      <Wrapper>
        <Surface />
        <Info>
          <DocumentHtml />
        </Info>
      </Wrapper>
    </WaxProvider>
  ),
})

/**
 * `placeholder` is shown while the document is empty.
 */
export const Placeholder = meta.story({
  args: {
    value: undefined,
    placeholder: 'Start typing…',
  },
})

/**
 * `readonly`, `spellCheck` and `className` are surface props and can change at
 * any time without remounting the editor.
 */
export const SurfaceOptions = meta.story({
  render: () => <SurfaceOptionsDemo />,
})

/**
 * `focusOnMount` is read once, when the surface mounts. Changing it later has
 * no effect.
 */
export const FocusOnMount = meta.story({
  render: () => <FocusOnMountDemo />,
})

/**
 * Every editor has history and ProseMirror's base keymap, plus a line break on
 * Shift-Enter, smart quotes, and em dashes and ellipses as you type. Features
 * add their own shortcuts, which run before these.
 */
export const Keyboard = meta.story({
  render: () => (
    <WaxProvider
      featureSet={emptyFeatureSet}
      value={'<p>Try the shortcuts here, and type "quotes", -- or ...</p>'}
    >
      <Wrapper>
        <Surface />
        <Info>
          <HistoryInfo />
          <Output>
            {shortcuts.map(([key, action]) => `${key}: ${action}`).join('\n')}
          </Output>
        </Info>
      </Wrapper>
    </WaxProvider>
  ),
})

/**
 * `useWax` gives any component inside the provider the current `state` and
 * the `view`. Components can read from the state and run commands on the view,
 * wherever they are placed: the buttons and the info panel here are not next
 * to the surface.
 */
export const ExternalControls = meta.story({
  render: () => (
    <WaxProvider
      featureSet={emptyFeatureSet}
      value="<p>Use the buttons above the editor.</p>"
    >
      <Columns>
        <Wrapper>
          <Controls />
          <Surface />
        </Wrapper>
        <Info>
          <CharacterCount />
          <SelectionInfo />
          <HistoryInfo />
        </Info>
      </Columns>
    </WaxProvider>
  ),
})

/**
 * The document lives in the provider, not the surface. The surface can unmount
 * and mount again (eg. in tabs) without losing content or history.
 */
export const SurfaceLifecycle = meta.story({
  render: () => <SurfaceLifecycleDemo />,
})

/**
 * Features extend the engine. The demo feature in this story adds:
 *
 * - a node: a divider (`<hr>`). Click it to select it, then drag it to move
 *   it: the drop cursor shows where it will land. With the divider first or
 *   last in the document, arrow keys past it show the gap cursor.
 * - a mark: a highlight (`<mark>`)
 * - shortcuts: Mod-Shift-h toggles the highlight, Mod-Enter inserts a divider
 * - an input rule: typing `---` at the start of a paragraph inserts a divider
 * - a plugin: every "TODO" is decorated
 *
 * The feature set also gives a `schemaOrder`, which fixes the order of nodes
 * and marks in the schema. Mark order decides how marks nest in the HTML.
 */
export const Features = meta.story({
  render: () => (
    <WaxProvider
      featureSet={demoFeatureSet}
      value="<p>Select text and press Mod-Shift-h. TODO: try the divider shortcuts.</p><hr><p>Drag the divider around.</p>"
    >
      <Wrapper>
        <Surface />
        <Info>
          <SchemaInfo />
          <DocumentHtml />
        </Info>
      </Wrapper>
    </WaxProvider>
  ),
})

/**
 * Features are fixed once the editor mounts, but a feature can have a `sync`
 * command that runs whenever a new feature set is passed in. Here it switches
 * a setting stored in the feature's plugin state.
 *
 * The same feature uses `transformTransaction`, which can change any edit
 * before it is applied: while shouting is on, inserted text is upper-cased.
 */
export const FeatureConfig = meta.story({
  render: () => <FeatureConfigDemo />,
})

/**
 * To change which features an editor has, mount a new editor with a `key`.
 * The content is parsed again with the new schema, so content the new schema
 * does not support is dropped.
 */
export const ChangingFeatures = meta.story({
  render: () => <ChangingFeaturesDemo />,
})

/**
 * Node views render a node with a React component, passed to the provider
 * through `nodeViews`. The component gets the `node`, the `view`, `getPos` and
 * whether the node is `selected`, and is rendered through a portal, so it has
 * React context: the colours here come from the theme.
 */
export const NodeViews = meta.story({
  render: () => (
    <WaxProvider
      featureSet={counterFeatureSet}
      nodeViews={counterNodeViews}
      value='<p>A counter: <span class="counter" data-count="3">3</span>. Click its button, or click it to select it.</p>'
    >
      <Wrapper>
        <Surface />
        <Info>
          <DocumentHtml />
        </Info>
      </Wrapper>
    </WaxProvider>
  ),
})

/**
 * Every provider is a separate editor, with its own document and history.
 */
export const MultipleEditors = meta.story({
  render: () => (
    <Columns>
      <PlainEditor value="<p>The first editor.</p>" />
      <PlainEditor value="<p>The second editor.</p>" />
    </Columns>
  ),
})
