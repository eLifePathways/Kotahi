import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type FocusEvent as ReactFocusEvent,
  type ReactNode,
} from 'react'
import type { Node, NodeSpec } from 'prosemirror-model'
import {
  Plugin,
  PluginKey,
  TextSelection,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import {
  addColumnAfter,
  addColumnBefore,
  cellAround,
  CellSelection,
  addRowAfter,
  addRowBefore,
  columnResizing,
  deleteColumn,
  deleteRow,
  goToNextCell,
  mergeCells,
  splitCell,
  tableEditing,
  tableNodes,
  toggleHeader,
} from 'prosemirror-tables'
import {
  Decoration,
  DecorationSet,
  type EditorView,
  type NodeView,
} from 'prosemirror-view'
import styled, { css, keyframes, type RuleSet } from 'styled-components'
import { grid, th } from '@coko/client'
import {
  AddColumnAfter,
  AddColumnBefore,
  AddRowAbove,
  AddRowBelow,
  Delete,
  DeleteColumn,
  DeleteRow,
  MergeCells,
  SplitCell,
} from '../../base/Icons'

import Button from '../../shared/Button'
import Switch from '../../shared/Switch'
import {
  canInsert,
  parseTrackedBlock,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import { Overlay, useWax, type WaxFeature } from '../editor'

// #region nodes
const {
  table_row: tableRow,
  table_cell: tableCell,
  table_header: tableHeader,
} = tableNodes({ cellContent: 'block+', cellAttributes: {} })

const tableNode = (tracked: boolean): NodeSpec => ({
  content: 'table_caption? table_body*',
  tableRole: 'wrapper',
  isolating: true,
  group: 'block',
  ...(tracked ? { attrs: trackedBlockAttrs } : {}),
  parseDOM: [
    { tag: 'table', ...(tracked ? { getAttrs: parseTrackedBlock } : {}) },
  ],
  toDOM: node => ['table', trackedBlockDOM(node.attrs), 0],
})

const tableCaption: NodeSpec = {
  content: 'block+',
  tableRole: 'caption',
  isolating: true,
  parseDOM: [{ tag: 'caption' }],
  toDOM: () => ['caption', 0],
}

const tableBody: NodeSpec = {
  content: 'table_row+',
  tableRole: 'table',
  isolating: true,
  parseDOM: [{ tag: 'tbody' }],
  toDOM: () => ['tbody', 0],
}
// #endregion nodes

type WrapperPosition = {
  node: Node
  start: number
  before: number
  after: number
}

const findWrapper = (state: EditorState): WrapperPosition | null => {
  const { $anchor } = state.selection

  for (let d = $anchor.depth; d > 0; d -= 1) {
    const node = $anchor.node(d)

    if (node.type.spec.tableRole === 'wrapper') {
      return {
        node,
        start: $anchor.start(d),
        before: $anchor.before(d),
        after: $anchor.after(d),
      }
    }
  }

  return null
}

type BodyPosition = { node: Node; pos: number }

const findBody = (state: EditorState): BodyPosition | null => {
  const { $from } = state.selection

  for (let d = $from.depth; d > 0; d -= 1) {
    if ($from.node(d).type.spec.tableRole === 'table')
      return { node: $from.node(d), pos: $from.before(d) }
  }

  const wrapper = findWrapper(state)
  let body: BodyPosition | null = null

  wrapper?.node.forEach((child, offset) => {
    if (!body && child.type.spec.tableRole === 'table')
      body = { node: child, pos: wrapper.start + offset }
  })

  return body
}

const fromTableBody =
  (command: Command): Command =>
  (state, dispatch, view) => {
    if (command(state)) return command(state, dispatch, view)

    const body = findBody(state)
    if (!body) return false

    const tr = state.tr.setSelection(
      TextSelection.near(state.doc.resolve(body.pos + 3)),
    )

    return command(state.apply(tr), inner => {
      inner.steps.forEach(step => tr.step(step))
      dispatch?.(tr.setSelection(state.selection.map(tr.doc, tr.mapping)))
    })
  }

const toggleHeaderRow: Command = fromTableBody(toggleHeader('row'))
const toggleHeaderColumn: Command = fromTableBody(toggleHeader('column'))

const hasCaption = (node: Node): boolean =>
  node.firstChild?.type.spec.tableRole === 'caption'

const addCaption: Command = (state, dispatch) => {
  const wrapper = findWrapper(state)
  if (!wrapper || hasCaption(wrapper.node)) return false
  if (!dispatch) return true

  const caption = state.schema.nodes.table_caption.createAndFill()
  const tr = state.tr.insert(wrapper.start, caption)
  dispatch(
    tr.setSelection(TextSelection.near(tr.doc.resolve(wrapper.start + 1))),
  )
  return true
}

const deleteCaption: Command = (state, dispatch) => {
  const wrapper = findWrapper(state)
  if (!wrapper || !hasCaption(wrapper.node)) return false

  const size = wrapper.node.firstChild.nodeSize
  dispatch?.(state.tr.delete(wrapper.start, wrapper.start + size))
  return true
}

const deleteTable: Command = (state, dispatch) => {
  const wrapper = findWrapper(state)
  if (!wrapper) return false

  dispatch?.(state.tr.delete(wrapper.before, wrapper.after).scrollIntoView())
  return true
}

export const canInsertTable = (state: EditorState): boolean =>
  canInsert(state.schema.nodes.table)(state)

export const insertTable =
  (rows: number, cols: number): Command =>
  (state, dispatch) => {
    if (!canInsertTable(state)) return false
    if (!dispatch) return true

    const { nodes } = state.schema
    const row = nodes.table_row.create(
      null,
      Array.from({ length: cols }, () => nodes.table_cell.createAndFill()),
    )
    const body = nodes.table_body.create(
      null,
      Array.from({ length: rows }, () => row),
    )

    dispatch(state.tr.replaceSelectionWith(nodes.table.create(null, body)))
    return true
  }

const nextCell: Command = goToNextCell(1)

const previousCell: Command = goToNextCell(-1)

const columnWidthsFor = (wrapper: Node): string[] => {
  let body: Node | null = null

  wrapper.forEach(child => {
    if (!body && child.type.spec.tableRole === 'table') body = child
  })

  const row = (body as Node | null)?.firstChild
  if (!row) return []

  const widths: string[] = []

  row.forEach(cell => {
    const { colspan, colwidth } = cell.attrs

    for (let j = 0; j < colspan; j += 1) {
      const width = colwidth && colwidth[j]
      widths.push(width ? `${width}px` : '')
    }
  })

  return widths
}

const colgroupWidget = (pos: number, widths: string[]): Decoration =>
  Decoration.widget(
    pos,
    () => {
      const colgroup = document.createElement('colgroup')

      widths.forEach(width => {
        const col = document.createElement('col')
        col.style.width = width
        colgroup.appendChild(col)
      })

      return colgroup
    },
    { side: -1, key: `colgroup-${widths.join(',')}` },
  )

const columnWidthDecorations = (doc: Node): DecorationSet => {
  const decorations: Decoration[] = []

  doc.descendants((node, pos) => {
    if (node.type.spec.tableRole !== 'wrapper') return true
    decorations.push(colgroupWidget(pos + 1, columnWidthsFor(node)))
    return false
  })

  return DecorationSet.create(doc, decorations)
}

type MenuKind = 'table' | 'cell'

type MenuState = { menu: MenuKind; keyboard: boolean } | null

const tableMenuKey = new PluginKey<MenuState>('tableMenu')

const keepMenu = 'keep'

const setTableMenu = (view: EditorView, menu: MenuState): void =>
  view.dispatch(view.state.tr.setMeta(tableMenuKey, menu))

const toggleTableMenu = (view: EditorView, menu: MenuKind): void =>
  setTableMenu(
    view,
    tableMenuKey.getState(view.state)?.menu === menu
      ? null
      : { menu, keyboard: false },
  )

const isMenuElement = (target: EventTarget | null): boolean =>
  target instanceof Element && !!target.closest('.table-menu')

const tableMenu = (): Plugin<MenuState> =>
  new Plugin<MenuState>({
    key: tableMenuKey,
    state: {
      init: (): MenuState => null,
      apply: (tr, value, _, state): MenuState => {
        const meta = tr.getMeta(tableMenuKey)
        if (meta === null || !findWrapper(state)) return null
        if (meta === keepMenu) return value
        if (meta) return meta
        return tr.docChanged || tr.selectionSet ? null : value
      },
    },
    props: {
      handleKeyDown: (view, event): boolean => {
        if (event.key !== 'Escape' || !tableMenuKey.getState(view.state))
          return false

        setTableMenu(view, null)
        return true
      },
      handleDOMEvents: {
        blur: (view, event): boolean => {
          if (
            tableMenuKey.getState(view.state) &&
            !isMenuElement(event.relatedTarget)
          )
            setTableMenu(view, null)

          return false
        },
      },
    },
  })

const openTableMenu =
  (menu: MenuKind): Command =>
  (state, dispatch) => {
    if (!findWrapper(state) || state.selection.$from.parent.type.spec.code)
      return false

    if (menu === 'cell' && currentCell(state) === null) return false

    dispatch?.(state.tr.setMeta(tableMenuKey, { menu, keyboard: true }))
    return true
  }

const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const menuShortcut: Record<MenuKind, string> = isMac
  ? { cell: '⌘↵', table: '⇧⌘↵' }
  : { cell: 'Ctrl+Enter', table: 'Ctrl+Shift+Enter' }

const menuButton = (
  view: EditorView,
  menu: MenuKind,
  label: string,
): HTMLButtonElement => {
  const button = document.createElement('button')
  button.className = `${menu}-menu-button`
  button.contentEditable = 'false'
  button.type = 'button'
  button.title = `${label} (${menuShortcut[menu]})`
  button.setAttribute('aria-label', label)
  button.setAttribute(
    'aria-keyshortcuts',
    menu === 'cell'
      ? 'Control+Enter Meta+Enter'
      : 'Control+Shift+Enter Meta+Shift+Enter',
  )
  button.textContent = '⋯'
  button.addEventListener('mousedown', event => event.preventDefault())
  button.addEventListener('click', () => toggleTableMenu(view, menu))
  return button
}

const currentCell = (state: EditorState): number | null => {
  const { selection } = state

  if (selection instanceof CellSelection) return selection.$headCell.pos
  return cellAround(selection.$head)?.pos ?? null
}

const trackAttributes = ['data-id', 'data-track', 'data-group', 'data-viewid']

const createTableView = (node: Node, view: EditorView): NodeView => {
  const dom = document.createElement('div')
  dom.className = 'table-wrapper'
  const scroller = dom.appendChild(document.createElement('div'))
  scroller.className = 'table-scroller'
  const tableDom = scroller.appendChild(document.createElement('table'))

  const tableButton = dom.appendChild(
    menuButton(view, 'table', 'Table options'),
  )

  const showTrack = (current: Node): void => {
    trackAttributes.forEach(name => dom.removeAttribute(name))
    Object.entries(trackedBlockDOM(current.attrs)).forEach(([name, value]) =>
      dom.setAttribute(name, String(value)),
    )
  }

  showTrack(node)

  return {
    dom,
    contentDOM: tableDom,
    update: (updated): boolean => {
      if (updated.type !== node.type) return false
      showTrack(updated)
      return true
    },
    stopEvent: (event): boolean =>
      tableButton.contains(event.target as globalThis.Node),
    ignoreMutation: mutation =>
      tableButton.contains(mutation.target) ||
      (mutation.type === 'attributes' &&
        [dom, scroller, tableDom].some(element => element === mutation.target)),
  }
}

const tableView = (): Plugin =>
  new Plugin({
    props: {
      nodeViews: { table: createTableView },
      decorations: (state): DecorationSet | null => {
        const wrapper = findWrapper(state)
        if (!wrapper) return null

        const decorations = [
          Decoration.node(wrapper.before, wrapper.after, {
            class: tableMenuKey.getState(state)
              ? 'table-focused table-menu-open'
              : 'table-focused',
          }),
        ]

        const cell = currentCell(state)
        const cellNode = cell === null ? null : state.doc.nodeAt(cell)

        if (cell !== null && cellNode) {
          decorations.push(
            Decoration.widget(
              cell + cellNode.nodeSize - 1,
              view => menuButton(view, 'cell', 'Cell options'),
              {
                side: 1,
                key: 'cell-menu-button',
                ignoreSelection: true,
                stopEvent: (): boolean => true,
              },
            ),
          )
        }

        return DecorationSet.create(state.doc, decorations)
      },
    },
  })

const columnWidthsKey = new PluginKey<DecorationSet>('tableColumnWidths')

const columnWidths = (): Plugin<DecorationSet> =>
  new Plugin<DecorationSet>({
    key: columnWidthsKey,
    state: {
      init: (_, state): DecorationSet => columnWidthDecorations(state.doc),
      apply: (tr, previous): DecorationSet =>
        tr.docChanged ? columnWidthDecorations(tr.doc) : previous,
    },
    props: {
      decorations: (state): DecorationSet => columnWidthsKey.getState(state),
    },
  })

type MenuAction = {
  label: string
  command: Command
  icon?: ReactNode
  danger?: boolean
  checked?: boolean
}

const isHeader = (cell: Node | null): boolean =>
  cell?.type.spec.tableRole === 'header_cell'

const headerState = (state: EditorState): { row: boolean; column: boolean } => {
  const body = findBody(state)?.node
  if (!body?.firstChild) return { row: false, column: false }

  let row = true
  let column = true
  body.firstChild.forEach(cell => {
    row = row && isHeader(cell)
  })
  body.forEach(bodyRow => {
    column = column && isHeader(bodyRow.firstChild)
  })

  return { row, column }
}

const MenuGrid = styled.div<{ $compact: boolean }>`
  align-items: center;
  display: grid;
  gap: ${grid(2)} ${grid(4)};
  grid-template-columns: auto auto;

  ${({ $compact }): RuleSet | false =>
    $compact &&
    css`
      gap: ${grid(1)} ${grid(4)};
    `}
`

const MenuHint = styled.kbd`
  color: ${th('colorTextPlaceholder')};
  font-family: inherit;
  font-size: ${th('fontSizeBaseSmaller')};
  grid-column: 1 / -1;
  justify-self: end;
`

const MenuLabel = styled.span`
  font-size: ${th('fontSizeBaseSmall')};
  font-weight: bold;
`

const MenuButtons = styled.div`
  align-items: center;
  display: flex;
  gap: ${grid(1)};

  && .ant-btn {
    transition-duration: 0.1s;
  }

  && .ant-btn .anticon {
    font-size: ${th('fontSizeHeading5')};
  }

  && .ant-btn-dangerous {
    margin-inline-start: ${grid(3)};
  }

  && .ant-btn-dangerous .anticon {
    font-size: ${th('fontSizeBase')};
  }
`

const cellGroups: [string, MenuAction[]][] = [
  [
    'Row',
    [
      {
        label: 'Add row above',
        command: addRowBefore,
        icon: <AddRowAbove />,
      },
      {
        label: 'Add row below',
        command: addRowAfter,
        icon: <AddRowBelow />,
      },
      { label: 'Delete row', command: deleteRow, icon: <DeleteRow /> },
    ],
  ],
  [
    'Column',
    [
      {
        label: 'Add column before',
        command: addColumnBefore,
        icon: <AddColumnBefore />,
      },
      {
        label: 'Add column after',
        command: addColumnAfter,
        icon: <AddColumnAfter />,
      },
      {
        label: 'Delete column',
        command: deleteColumn,
        icon: <DeleteColumn />,
      },
    ],
  ],
  [
    'Cell',
    [
      { label: 'Merge cells', command: mergeCells, icon: <MergeCells /> },
      { label: 'Split cell', command: splitCell, icon: <SplitCell /> },
    ],
  ],
]

const tableGroups = (
  captioned: boolean,
  headers: { row: boolean; column: boolean },
): [string, MenuAction[]][] => [
  [
    'Header',
    [
      { label: 'Row', command: toggleHeaderRow, checked: headers.row },
      { label: 'Column', command: toggleHeaderColumn, checked: headers.column },
    ],
  ],
  [
    'Table',
    [
      {
        label: 'Caption',
        command: captioned ? deleteCaption : addCaption,
        checked: captioned,
      },
      {
        label: 'Delete table',
        command: deleteTable,
        icon: <Delete />,
        danger: true,
      },
    ],
  ],
]

const menuControls = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>('button:not(:disabled)'),
]

const TableMenuOverlay = (): ReactNode => {
  const { view, state } = useWax()
  const gridRef = useRef<HTMLDivElement>(null)
  const wrapper = findWrapper(state)
  const menuState = tableMenuKey.getState(state)
  const menu = menuState?.menu
  const keyboard = !!menuState?.keyboard

  useEffect(() => {
    if (!menu || !keyboard) return undefined

    let frame = requestAnimationFrame(function focusFirst() {
      const container = gridRef.current
      if (container) menuControls(container)[0]?.focus()
      else frame = requestAnimationFrame(focusFirst)
    })

    return (): void => cancelAnimationFrame(frame)
  }, [menu, keyboard])

  if (!view || !wrapper || !menu) return null

  const close = (): void => {
    setTableMenu(view, null)
    view.focus()
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }

    const horizontal = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    const vertical = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!horizontal && !vertical) return

    event.preventDefault()
    event.stopPropagation()
    const active = document.activeElement as HTMLElement

    if (horizontal) {
      const controls = menuControls(event.currentTarget)
      const index = controls.indexOf(active)
      const next = (index + horizontal + controls.length) % controls.length
      controls[next]?.focus()
      return
    }

    const rows = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[data-menu-row]'),
    ]
      .map(row => menuControls(row))
      .filter(controls => controls.length)

    const rowIndex = rows.findIndex(controls => controls.includes(active))
    const target = rows[(rowIndex + vertical + rows.length) % rows.length]
    const { left, width } = active.getBoundingClientRect()
    const centre = left + width / 2

    const closest = target.reduce((best, control) => {
      const box = control.getBoundingClientRect()
      const bestBox = best.getBoundingClientRect()
      return Math.abs(box.left + box.width / 2 - centre) <
        Math.abs(bestBox.left + bestBox.width / 2 - centre)
        ? control
        : best
    })

    closest.focus()
  }

  const handleBlur = (event: ReactFocusEvent<HTMLDivElement>): void => {
    const next = event.relatedTarget
    if (!next || event.currentTarget.contains(next)) return
    if (!view.dom.contains(next)) setTableMenu(view, null)
  }

  const groups =
    menu === 'cell'
      ? cellGroups
      : tableGroups(hasCaption(wrapper.node), headerState(state))

  const anchor =
    menu === 'cell'
      ? view.dom.querySelector('.cell-menu-button')
      : (view.nodeDOM(wrapper.before) as HTMLElement | null)?.querySelector(
          '.table-menu-button',
        )

  const run = (command: Command): void => {
    command(
      view.state,
      tr => view.dispatch(tr.setMeta(tableMenuKey, keepMenu)),
      view,
    )

    if (!tableMenuKey.getState(view.state)) {
      view.focus()
      return
    }

    requestAnimationFrame(() => {
      const container = gridRef.current
      if (!container || container.contains(document.activeElement)) return
      const [first] = menuControls(container)
      if (first) first.focus()
      else view.focus()
    })
  }

  return (
    <Overlay
      anchorElement={anchor}
      className="table-menu"
      label={menu === 'cell' ? 'Cell options' : 'Table options'}
      placement={['bottomRight', 'topRight']}
    >
      <MenuGrid
        $compact={menu === 'cell'}
        onBlur={handleBlur}
        onKeyDownCapture={handleKeyDown}
        ref={gridRef}
      >
        {groups.map(([group, actions]) => [
          <MenuLabel key={`${group}-label`}>{group}</MenuLabel>,
          <MenuButtons
            data-menu-row
            key={`${group}-buttons`}
            onMouseDown={(event): void => event.preventDefault()}
          >
            {actions.map(({ label, command, icon, danger, checked }) =>
              checked === undefined ? (
                <Button
                  aria-label={icon ? label : `${group} ${label.toLowerCase()}`}
                  danger={danger}
                  disabled={!command(state)}
                  ghost={danger}
                  icon={icon}
                  key={label}
                  onClick={(): void => run(command)}
                  size={danger || menu === 'cell' ? 'medium' : undefined}
                  title={icon ? label : undefined}
                  type={danger ? 'primary' : 'text'}
                >
                  {icon ? null : label}
                </Button>
              ) : (
                <Switch
                  aria-label={`${group} ${label.toLowerCase()}`}
                  checked={checked}
                  checkedChildren={label}
                  disabled={!command(state)}
                  key={label}
                  onChange={(): void => run(command)}
                  unCheckedChildren={label}
                />
              ),
            )}
          </MenuButtons>,
        ])}
        <MenuHint>{menuShortcut[menu]}</MenuHint>
      </MenuGrid>
    </Overlay>
  )
}

// #region styled
const fadeIn = keyframes`
  from {
    opacity: 0;
  }
`

const styles = css`
  :where(&) {
    counter-reset: table;
  }

  :where(&) .table-wrapper {
    border-radius: ${th('borderRadius')};
    counter-increment: table;
    outline: 2px solid transparent;
    padding: ${grid(4)};
    position: relative;
    transition: outline-color 0.2s ease;
  }

  :where(&) .table-scroller {
    overflow-x: auto;
  }

  :where(&.ProseMirror-focused) .table-wrapper.table-focused,
  :where(&) .table-wrapper.table-menu-open {
    outline-color: ${th('colorPrimary')};
  }

  :where(&) .table-menu-button,
  :where(&) .cell-menu-button {
    background: ${th('colorBackground')};
    border: 1px solid ${th('colorPrimary')};
    border-radius: ${th('borderRadius')};
    align-items: center;
    color: ${th('colorPrimary')};
    cursor: pointer;
    display: flex;
    font-size: ${th('fontSizeHeading6')};
    height: ${grid(6)};
    justify-content: center;
    line-height: 1;
    padding: 0;
    position: absolute;
    visibility: hidden;
    width: ${grid(6)};
  }

  :where(&) .table-menu-button {
    right: ${grid(1)};
    top: ${grid(1)};
  }

  :where(&) .cell-menu-button {
    right: ${grid(0.5)};
    top: ${grid(0.5)};
  }

  :where(&.ProseMirror-focused) .table-focused .table-menu-button,
  :where(&.ProseMirror-focused) .cell-menu-button,
  :where(&) .table-menu-open .table-menu-button,
  :where(&) .table-menu-open .cell-menu-button {
    visibility: visible;
  }

  :where(&) table {
    border: 1px solid ${th('colorContainerBorder')};
    border-collapse: separate;
    border-radius: ${th('borderRadius')};
    border-spacing: 0;
    box-sizing: border-box;
    table-layout: fixed;
    width: 100%;
  }

  :where(&) .table-wrapper::before {
    content: 'Table ' counter(table);
    display: block;
    font-family: ${th('fontInterface')};
    font-size: ${th('fontSizeBaseSmall')};
    font-weight: bold;
    text-align: start;
  }

  :where(&) table > caption {
    padding-bottom: ${grid(1)};
    text-align: start;
  }

  :where(&) table > caption > p:only-child:has(> br:only-child)::before {
    color: ${th('colorTextPlaceholder')};
    content: 'Caption';
    float: left;
    height: 0;
    pointer-events: none;
  }

  :where(&) th,
  :where(&) td {
    border-bottom: 1px solid ${th('colorContainerBorder')};
    border-right: 1px solid ${th('colorContainerBorder')};
    padding: ${grid(0.5)} ${grid(1)};
    position: relative;
    vertical-align: top;
  }

  :where(&) :is(th, td):last-child {
    border-right: 0;
  }

  :where(&) tr:last-child > :is(th, td) {
    border-bottom: 0;
  }

  :where(&) tr:first-child > :first-child {
    border-top-left-radius: ${th('borderRadius')};
  }

  :where(&) tr:first-child > :last-child {
    border-top-right-radius: ${th('borderRadius')};
  }

  :where(&) tr:last-child > :first-child {
    border-bottom-left-radius: ${th('borderRadius')};
  }

  :where(&) tr:last-child > :last-child {
    border-bottom-right-radius: ${th('borderRadius')};
  }

  :where(&) th {
    background-color: ${th('colorFurniture')};
    font-weight: bold;
    text-align: start;
  }

  :where(&) .column-resize-handle {
    animation: ${fadeIn} 0.2s ease;
    background-color: ${th('colorPrimary')};
    bottom: 0;
    pointer-events: none;
    position: absolute;
    right: -2px;
    top: 0;
    width: 4px;
    z-index: 20;
  }

  :where(&) :is(td, th):last-child .column-resize-handle {
    right: 0;
  }

  :where(&).resize-cursor {
    cursor: col-resize;
  }

  :where(&) .selectedCell {
    background-color: ${th('colorPrimaryVeryLight')};
  }
`
// #endregion styled

const tables: WaxFeature = {
  name: 'tables',
  styles,
  overlay: TableMenuOverlay,
  nodes: ({ tracked }) => ({
    table: tableNode(tracked),
    table_caption: tableCaption,
    table_body: tableBody,
    table_row: tableRow,
    table_cell: tableCell,
    table_header: tableHeader,
  }),
  shortcuts: {
    Tab: nextCell,
    'Shift-Tab': previousCell,
    'Mod-Enter': openTableMenu('cell'),
    'Mod-Shift-Enter': openTableMenu('table'),
  },
  plugins: () => ({
    tableColumnResizing: columnResizing({ View: null }),
    tableEditing: tableEditing(),
    tableColumnWidths: columnWidths(),
    tableView: tableView(),
    tableMenu: tableMenu(),
  }),
}

export default tables
