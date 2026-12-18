import { useState, type ReactNode } from 'react'
import { InputNumber, Popover } from 'antd'
import styled from 'styled-components'
import { grid } from '@coko/client'
import { Table } from '../../base/Icons'

import Button from '../../shared/Button'
import { useWax } from '../editor'
import { canInsertTable, insertTable } from '../features/tables'

const Form = styled.form`
  align-items: center;
  display: flex;
  gap: ${grid(1)};
`

export const InsertTableButton = (): ReactNode => {
  const {
    active: { view, state },
  } = useWax()
  const enabled = canInsertTable(state)
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState(2)
  const [cols, setCols] = useState(2)

  const insert = (): void => {
    if (view) insertTable(rows, cols)(view.state, view.dispatch)
    setOpen(false)
    view?.focus()
  }

  const content = (
    <Form
      onSubmit={(event): void => {
        event.preventDefault()
        insert()
      }}
    >
      <InputNumber
        aria-label="Rows"
        max={50}
        min={1}
        onChange={(value): void => setRows(value ?? 1)}
        value={rows}
      />
      ×
      <InputNumber
        aria-label="Columns"
        max={20}
        min={1}
        onChange={(value): void => setCols(value ?? 1)}
        value={cols}
      />
      <Button htmlType="submit" size="small" type="primary">
        Insert
      </Button>
    </Form>
  )

  return (
    <Popover
      content={content}
      onOpenChange={setOpen}
      open={open}
      trigger="click"
    >
      <Button
        aria-label="Insert table"
        disabled={!enabled}
        icon={<Table />}
        size="small"
        title="Insert table"
        type="text"
      />
    </Popover>
  )
}
