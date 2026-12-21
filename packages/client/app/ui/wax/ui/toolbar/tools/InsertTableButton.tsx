import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Popover } from 'antd'
import styled, { createGlobalStyle, css, type RuleSet } from 'styled-components'
import { grid, th } from '@coko/client'
import { Table } from '../../../../base/Icons'

import { useWax } from '../../../editor'
import { canInsertTable, insertTable } from '../../../features/tables'
import ToolbarButton from '../ToolbarButton'

const MAX_SIZE = 20
const MIN_SHOWN = 5
const CELL_SIZE = 16
const GUTTER_SIZE = 5
const STEP = CELL_SIZE + GUTTER_SIZE
const ARROW_SIZE = 16

type Size = { rows: number; cols: number }

const MOTION = 'wax-table-picker-fade'

const PickerMotion = createGlobalStyle`
  .${MOTION}-enter,
  .${MOTION}-appear {
    opacity: 0;
  }

  .${MOTION}-enter-active,
  .${MOTION}-appear-active {
    opacity: 1;
    transition: opacity 100ms ease-out;
  }

  .${MOTION}-leave-active {
    opacity: 0;
    transition: opacity 100ms ease-in;
  }

  @media (prefers-reduced-motion: reduce) {
    .${MOTION}-enter-active,
    .${MOTION}-appear-active,
    .${MOTION}-leave-active {
      transition: none;
    }
  }
`

const Picker = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  outline: none;
`

const Cells = styled.div<{ $cols: number }>`
  cursor: pointer;
  display: grid;
  gap: ${GUTTER_SIZE}px;
  grid-template-columns: repeat(
    ${(props): number => props.$cols},
    ${CELL_SIZE}px
  );
  width: fit-content;
`

const Cell = styled.span<{ $selected: boolean }>`
  border: 1px solid ${th('colorBorder')};
  height: ${CELL_SIZE}px;
  transition: background-color 80ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  ${(props): RuleSet | false =>
    props.$selected &&
    css`
      background: ${th('colorPrimary')};
    `}
`

const SizeLabel = styled.span`
  font-size: ${th('fontSizeBaseSmall')};
  line-height: 1;
`

const clamp = (value: number): number => Math.min(MAX_SIZE, Math.max(1, value))

const shown = (selected: number): number =>
  Math.min(MAX_SIZE, Math.max(MIN_SHOWN, selected + 1))

const keySteps: Record<string, Partial<Size>> = {
  ArrowDown: { rows: 1 },
  ArrowUp: { rows: -1 },
  ArrowRight: { cols: 1 },
  ArrowLeft: { cols: -1 },
}

type TableSizePickerProps = {
  onSelect: (size: Size) => void
}

const TableSizePicker = ({ onSelect }: TableSizePickerProps): ReactNode => {
  const [size, setSize] = useState<Size>({ rows: 1, cols: 1 })
  const [tracking, setTracking] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const cellsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.focus()
  }, [])

  const track = (event: { clientX: number; clientY: number }): void => {
    const origin = cellsRef.current?.getBoundingClientRect()
    if (!origin) return
    const rows = clamp(Math.ceil((event.clientY - origin.top) / STEP))
    const cols = clamp(Math.ceil((event.clientX - origin.left) / STEP))

    setSize(current =>
      current.rows === rows && current.cols === cols ? current : { rows, cols },
    )
  }

  useEffect(() => {
    if (!tracking) return undefined
    document.addEventListener('pointermove', track)
    return (): void => document.removeEventListener('pointermove', track)
  }, [tracking])

  const rows = shown(size.rows)
  const cols = shown(size.cols)
  const label = `${size.rows} × ${size.cols}`

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter') {
      event.preventDefault()
      onSelect(size)
      return
    }

    const step = keySteps[event.key]
    if (!step) return
    event.preventDefault()

    setSize(current => ({
      rows: clamp(current.rows + (step.rows ?? 0)),
      cols: clamp(current.cols + (step.cols ?? 0)),
    }))
  }

  return (
    <Picker
      aria-label={`Table size, ${label}`}
      onKeyDown={handleKeyDown}
      ref={ref}
      role="group"
      tabIndex={0}
    >
      <Cells
        $cols={cols}
        onMouseDown={(event): void => {
          event.preventDefault()
          onSelect(size)
        }}
        onPointerEnter={(event): void => {
          track(event)
          setTracking(true)
        }}
        ref={cellsRef}
      >
        {Array.from({ length: rows * cols }, (_, index) => {
          const row = Math.floor(index / cols) + 1
          const col = (index % cols) + 1

          return (
            <Cell
              $selected={row <= size.rows && col <= size.cols}
              aria-hidden
              key={`${row}-${col}`}
            />
          )
        })}
      </Cells>
      <SizeLabel aria-live="polite">{label}</SizeLabel>
    </Picker>
  )
}

export const InsertTableButton = (): ReactNode => {
  const {
    active: { view, state },
  } = useWax()
  const enabled = canInsertTable(state)
  const [open, setOpen] = useState(false)
  const [arrowLeft, setArrowLeft] = useState<number>()
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleOpenChange = (next: boolean): void => {
    const width = buttonRef.current?.offsetWidth
    if (next && width) setArrowLeft(width / 2 - ARROW_SIZE / 2)
    setOpen(next)
  }

  const insert = ({ rows, cols }: Size): void => {
    if (view) insertTable(rows, cols)(view.state, view.dispatch)
    setOpen(false)
    view?.focus()
  }

  return (
    <>
      <PickerMotion />
      <Popover
        align={{ offset: [0, 8] }}
        content={<TableSizePicker onSelect={insert} />}
        destroyOnHidden
        motion={{ motionName: MOTION }}
        onOpenChange={handleOpenChange}
        open={open}
        placement="bottomLeft"
        styles={{ arrow: { left: arrowLeft } }}
        trigger="click"
      >
        <ToolbarButton
          active={open}
          disabled={!enabled}
          icon={<Table />}
          ref={buttonRef}
          title="Insert table"
        />
      </Popover>
    </>
  )
}
