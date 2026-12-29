import {
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { grid, th } from '@coko/client'
import styled, { type RuleSet } from 'styled-components'
import 'prosemirror-view/style/prosemirror.css'
import 'prosemirror-gapcursor/style/gapcursor.css'

import { WaxContext } from './context'

const Mount = styled.div<{ $styles: RuleSet[] }>`
  outline: 2px solid transparent;
  transition: outline-color 0.2s ease;

  &:focus-visible {
    outline-color: ${th('colorPrimary')};
    outline-offset: 0;
  }

  &[aria-invalid='true'] {
    outline-color: ${th('colorError')};
  }

  :where(&) {
    height: 100%;
    overflow: auto;
  }

  :where(&[contenteditable='true']) {
    border: 1px solid ${th('colorBorder')};
    border-radius: ${th('borderRadius')};
    padding: ${grid(2)};
  }

  :where(&) p {
    margin: ${grid(3)} 0;
  }

  :where(&) > :first-child {
    margin-top: 0;
  }

  :where(&) > :last-child {
    margin-bottom: 0;
  }

  /* CSS to handle the placeholder text */
  :where(&) .empty-node::before {
    color: ${th('colorBorder')};
    float: left;
    font-style: italic;
    height: 0;
    pointer-events: none;
  }

  :where(&) p.empty-node:first-child::before {
    content: attr(data-content);
  }

  ${({ $styles }): RuleSet[] => $styles}
`

type WaxSurfaceProps = {
  className?: string
  focusOnMount?: boolean
  invalid?: boolean
  readonly?: boolean
  spellCheck?: boolean
}

const WaxSurface = ({
  className,
  focusOnMount = false,
  invalid = false,
  readonly = false,
  spellCheck = false,
}: WaxSurfaceProps): ReactNode => {
  const context = useContext(WaxContext)
  if (!context) throw new Error('WaxSurface must be used inside a WaxProvider')

  const { store, setMount, styles } = context
  const [focusOnMountAtStart] = useState(focusOnMount)

  const view = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().view,
  )

  useLayoutEffect(() => {
    view?.setProps({
      attributes: {
        'data-testid': 'wax-surface',
        spellcheck: spellCheck ? 'true' : 'false',
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
      },
      editable: () => !readonly,
    })
  }, [view, spellCheck, invalid, readonly])

  useLayoutEffect(() => {
    if (view && focusOnMountAtStart) view.focus()
  }, [view, focusOnMountAtStart])

  return (
    <div className={className}>
      <Mount $styles={styles} ref={setMount} />
    </div>
  )
}

export default WaxSurface
