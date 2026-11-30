import {
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import styled from 'styled-components'
import 'prosemirror-view/style/prosemirror.css'
import 'prosemirror-gapcursor/style/gapcursor.css'

import { WaxContext } from './context'

const Mount = styled.div`
  /* CSS to handle the placeholder text */
  :where(&) .empty-node::before {
    float: left;
    height: 0;
    pointer-events: none;
  }

  :where(&) p.empty-node:first-child::before {
    content: attr(data-content);
  }
`

type WaxSurfaceProps = {
  className?: string
  focusOnMount?: boolean
  readonly?: boolean
  spellCheck?: boolean
}

const WaxSurface = ({
  className,
  focusOnMount = false,
  readonly = false,
  spellCheck = false,
}: WaxSurfaceProps): ReactNode => {
  const context = useContext(WaxContext)
  if (!context) throw new Error('WaxSurface must be used inside a WaxProvider')

  const { store, setMount } = context
  const [focusOnMountAtStart] = useState(focusOnMount)

  const view = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().view,
  )

  useLayoutEffect(() => {
    view?.setProps({
      attributes: {
        spellcheck: spellCheck ? 'true' : 'false',
        ...(className ? { class: className } : {}),
      },
      editable: () => !readonly,
    })
  }, [view, spellCheck, className, readonly])

  useLayoutEffect(() => {
    if (view && focusOnMountAtStart) view.focus()
  }, [view, focusOnMountAtStart])

  return <Mount ref={setMount} />
}

export default WaxSurface
