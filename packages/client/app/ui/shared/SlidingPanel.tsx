import type { ReactNode } from 'react'
import styled from 'styled-components'
import { th } from '@coko/client'

import { collapseTransition } from '../constants'

// && beats ambient "last child" flex rules some host layouts apply.
const Wrapper = styled.div<{ $isOpen: boolean; $width: string }>`
  && {
    background-color: ${th('colorBackground')};
    border-left: 1px solid ${th('colorBorder')};

    display: flex;
    overflow: hidden;

    max-width: ${(props): string => props.$width};
    min-width: 0;

    flex: ${(props): string =>
      props.$isOpen ? `0 0 ${props.$width}` : '0 0 0'};
    border-left-width: ${(props): string => (props.$isOpen ? '1px' : '0')};
    transition:
      flex ${collapseTransition},
      border-left-width ${collapseTransition};
    will-change: flex-basis;
  }
`

// Fixed width so it isn't reflowed on every frame of Wrapper's transition.
const Content = styled.div<{ $width: string }>`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: ${(props): string => props.$width};
`

type SlidingPanelProps = {
  /** Whether the panel is expanded. */
  isOpen: boolean
  /** Width of the open panel, as a CSS length. */
  width: string
  children: ReactNode
  /** Forwarded to the root element, eg. for a parent to size or style it. */
  className?: string
  'data-testid'?: string
}

/**
 * Side panel that slides open and shut by animating its width. Its content
 * keeps the open width throughout and is inert while the panel is shut.
 */
const SlidingPanel = ({
  isOpen,
  width,
  children,
  className,
  'data-testid': testId,
}: SlidingPanelProps): ReactNode => (
  <Wrapper
    $isOpen={isOpen}
    $width={width}
    className={className}
    data-testid={testId}
  >
    <Content $width={width} inert={!isOpen}>
      {children}
    </Content>
  </Wrapper>
)

export default SlidingPanel
