import type { ReactNode } from 'react'
import { Link } from '../../base/Icons'

import Button from '../../shared/Button'
import { useWax } from '../editor'
import { canEditLink, getActiveLink, openLinkEditor } from '../features/link'

const LinkButton = (): ReactNode => {
  const {
    active: { view, state },
  } = useWax()

  const active = Boolean(getActiveLink(state))

  return (
    <Button
      aria-label="Link"
      aria-pressed={active}
      disabled={!canEditLink(state)}
      icon={<Link />}
      onClick={(): void => {
        if (view) openLinkEditor(view.state, view.dispatch)
      }}
      onMouseDown={(event): void => event.preventDefault()}
      size="small"
      title="Link"
      type={active ? 'primary' : 'text'}
    />
  )
}

export default LinkButton
