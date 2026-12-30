import type { ReactNode } from 'react'
import styled from 'styled-components'
import { Result } from 'antd'
import { grid, th } from '@coko/client'

type EmptyStateProps = {
  className?: string
  description?: ReactNode
  icon: ReactNode
  title: ReactNode
}

const Wrapper = styled(Result)`
  padding: ${grid(3)} 0 ${grid(2)};

  .ant-result-icon {
    margin-bottom: ${grid(3)};
  }

  .ant-result-title {
    color: ${th('colorTextMuted')};
    font-size: calc(${th('fontSizeBase')} * 1.1);
    font-weight: 500;
    margin-bottom: ${grid(1)};
  }

  .ant-result-subtitle {
    color: ${th('colorTextMuted')};
  }
`

const IconCircle = styled.span`
  align-items: center;
  background-color: ${th('colorBackgroundHue')};
  border-radius: 50%;
  color: ${th('colorTextMuted')};
  display: inline-flex;
  font-size: calc(${th('fontSizeBase')} * 1.2);
  height: ${grid(11)};
  justify-content: center;
  width: ${grid(11)};
`

const EmptyState = ({
  className,
  description,
  icon,
  title,
}: EmptyStateProps): ReactNode => (
  <Wrapper
    className={className}
    icon={<IconCircle aria-hidden>{icon}</IconCircle>}
    subTitle={description}
    title={title}
  />
)

export default EmptyState
