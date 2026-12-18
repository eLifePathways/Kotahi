import type { ReactNode } from 'react'

import { WaxSurface } from '../../editor'
import { WordCount } from '../../ui'
import {
  ReadOnlySimpleEditorDiv,
  SimpleEditorDiv,
  SimpleGrid,
  SimpleInfoContainer,
  SimpleMenu,
} from '../styles/editorStyles'
import { SimpleToolbar } from './toolbars'

type SimpleLayoutProps = {
  readonly: boolean
  spellCheck: boolean
  testId?: string
}

const SimpleLayout = ({
  readonly,
  spellCheck,
  testId,
}: SimpleLayoutProps): ReactNode => (
  <>
    <SimpleGrid $readonly={readonly}>
      {readonly ? (
        <ReadOnlySimpleEditorDiv
          className="wax-surface-scroll"
          data-testid={testId ?? 'read-only-simple-editor-div'}
        >
          <WaxSurface readonly={readonly} spellCheck={spellCheck} />
        </ReadOnlySimpleEditorDiv>
      ) : (
        <>
          <SimpleMenu>
            <SimpleToolbar />
          </SimpleMenu>
          <SimpleEditorDiv className="wax-surface-scroll" data-testid={testId}>
            <WaxSurface readonly={readonly} spellCheck={spellCheck} />
          </SimpleEditorDiv>
        </>
      )}
    </SimpleGrid>
    {!readonly ? (
      <SimpleInfoContainer>
        <WordCount />
      </SimpleInfoContainer>
    ) : null}
  </>
)

export default SimpleLayout
