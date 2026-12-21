import type { ReactNode } from 'react'
import type { Attrs } from 'prosemirror-model'
import type { EditorState } from 'prosemirror-state'
import styled from 'styled-components'
import { grid } from '@coko/client'

import Select from '../../../../shared/Select'
import { useWax } from '../../../editor'
import { canSetTitle } from '../../../features/title'

type BlockType = {
  value: string
  label: string
  node: string
  attrs?: Attrs
  isAllowed?: (state: EditorState) => boolean
}

const heading = (level: number): BlockType => ({
  value: `heading${level}`,
  label: `Heading ${level}`,
  node: `heading${level}`,
})

const blockTypes: BlockType[] = [
  {
    value: 'paragraph',
    label: 'Paragraph',
    node: 'paragraph',
    attrs: { class: 'paragraph' },
  },
  {
    value: 'title',
    label: 'Title',
    node: 'title',
    isAllowed: canSetTitle,
  },
  heading(2),
  heading(3),
  heading(4),
  heading(5),
  heading(6),
]

const StyledSelect = styled(Select)`
  display: inline-block;
  width: ${grid(30)};
`

type BlockTypeSelectProps = {
  className?: string
}

const BlockTypeSelect = ({ className }: BlockTypeSelectProps): ReactNode => {
  const { state, commands, can, isNodeActive } = useWax()

  const isEnabled = (type: BlockType): boolean =>
    can.setBlockType(type.node, type.attrs) &&
    (!type.isAllowed || type.isAllowed(state))

  const options = blockTypes
    .filter(type => state.schema.nodes[type.node])
    .map(type => ({
      value: type.value,
      label: type.label,
      disabled: !isNodeActive(type.node) && !isEnabled(type),
    }))

  const current = blockTypes.find(
    type => state.schema.nodes[type.node] && isNodeActive(type.node),
  )?.value

  const handleChange = (value: unknown): void => {
    const type = blockTypes.find(t => t.value === value)
    if (type) commands.setBlockType(type.node, type.attrs)
  }

  return (
    <StyledSelect
      aria-label="Block type"
      className={className}
      onChange={handleChange}
      options={options}
      placeholder="Block type"
      size="small"
      value={current}
    />
  )
}

export default BlockTypeSelect
