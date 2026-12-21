import { useContext, type ReactNode } from 'react'
import { NodeSelection } from 'prosemirror-state'

import Button from '../../shared/Button'
import { WaxContext } from './context'
import Overlay from './Overlay'
import overlayFocus from './overlayFocus'
import useWax from './useWax'

export const selectionActionsFocus = overlayFocus(
  'selectionActions',
  'selection-actions',
)

const SelectionActions = (): ReactNode => {
  const context = useContext(WaxContext)
  const { view, state } = useWax()

  if (!view || !context || state.selection.empty) return null
  if (state.selection instanceof NodeSelection) return null
  if (!selectionActionsFocus.isReady(state)) return null

  const actions = context.features
    .flatMap(feature => feature.selectionActions ?? [])
    .filter(action => action.run(state, undefined, view))

  if (!actions.length) return null

  return (
    <Overlay
      className="selection-actions"
      from={state.selection.to}
      label="Selection actions"
      placement={['bottomLeft', 'topLeft']}
    >
      {actions.map(
        ({
          label,
          icon,
          title,
          color = 'primary',
          run,
          focusEditor = true,
        }) => (
          <Button
            color={color}
            danger={color === 'danger'}
            icon={icon}
            key={label}
            onClick={(): void => {
              run(view.state, view.dispatch, view)
              if (focusEditor) view.focus()
            }}
            onMouseDown={(event): void => event.preventDefault()}
            size="small"
            title={title}
            variant="text"
          >
            {label}
          </Button>
        ),
      )}
    </Overlay>
  )
}

export default SelectionActions
