import { useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import preview from '../../.storybook/preview'
import Button from '../../app/ui/shared/Button'
import SlidingPanel from '../../app/ui/shared/SlidingPanel'

const Wrapper = styled.div`
  border: 1px solid ${th('colorBorder')};
  display: flex;
  height: ${grid(120)};
`

const MainContent = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${grid(4)};
  padding: ${grid(4)};
`

const PanelBody = styled.div`
  padding: ${grid(4)};
`

type DemoProps = { initialOpen: boolean }

const Demo = ({ initialOpen }: DemoProps): ReactNode => {
  const [isOpen, setIsOpen] = useState(initialOpen)

  return (
    <Wrapper>
      <MainContent>
        <div>
          <Button onClick={() => setIsOpen(open => !open)}>
            {isOpen ? 'Close panel' : 'Open panel'}
          </Button>
        </div>
        <p>
          The main content takes the space the panel leaves. While the panel
          slides, its content keeps the open width, so only the edge moves.
        </p>
      </MainContent>
      <SlidingPanel isOpen={isOpen} width="20em">
        <PanelBody>
          <p>
            Panel content. It can&apos;t be reached while the panel is shut.
          </p>
          <Button>A button inside the panel</Button>
        </PanelBody>
      </SlidingPanel>
    </Wrapper>
  )
}

const meta = preview.meta({
  component: SlidingPanel,
})

/**
 * `SlidingPanel` is a side panel that slides open and shut by animating its
 * width. The parent owns whether it is open and gives it a `width`; the
 * content keeps that width throughout and is inert while the panel is shut.
 * The chat panel and the manuscript editor's comments column are built on it.
 */
export const Open = meta.story({
  render: () => <Demo initialOpen />,
})

/**
 * Starting shut. Open it to see it slide in.
 */
export const Closed = meta.story({
  render: () => <Demo initialOpen={false} />,
})
