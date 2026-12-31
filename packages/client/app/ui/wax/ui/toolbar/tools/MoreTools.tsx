import type { ReactNode } from 'react'
import { Popover } from 'antd'
import styled from 'styled-components'
import { grid } from '@coko/client'
import { More } from '../../../../base/Icons'

import ToolbarButton from '../ToolbarButton'

const Tools = styled.div`
  display: flex;
  gap: ${grid(0.5)};
`

type MoreToolsProps = {
  children: ReactNode
  title?: string
}

const MoreTools = ({
  children,
  title = 'More tools',
}: MoreToolsProps): ReactNode => (
  <Popover content={<Tools>{children}</Tools>} trigger="click">
    <ToolbarButton icon={<More />} title={title} />
  </Popover>
)

export default MoreTools
