import type { ReactNode } from 'react'
import styled from 'styled-components'
import { grid, th } from '@coko/client'
import { ChevronLeft, ChevronRight } from '../../../../base/Icons'

import Select from '../../../../shared/Select'
import Switch from '../../../../shared/Switch'
import { useWax } from '../../../editor'
import {
  changesHidden,
  findTrackedChanges,
  goToNextChange,
  goToPreviousChange,
  setChangesVisible,
} from '../../../features/trackChanges'
import CommandButton from '../CommandButton'

const StyledSelect = styled(Select)`
  min-width: ${grid(28)};
  width: auto;
`

const SwitchArea = styled.span`
  font-size: ${th('fontSizeBaseSmall')};
  white-space: nowrap;
`

const NavigatorWrapper = styled.span`
  align-items: center;
  display: inline-flex;
`

const Count = styled.span`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
`

type TrackingModeProps = {
  className?: string
  suggesting: boolean
  onChange: (suggesting: boolean) => void
  disabled?: boolean
}

export const TrackingMode = ({
  className,
  suggesting,
  onChange,
  disabled = false,
}: TrackingModeProps): ReactNode => (
  <StyledSelect
    aria-label="Editing mode"
    className={className}
    disabled={disabled}
    onChange={(value): void => onChange(value === 'suggesting')}
    options={[
      { value: 'editing', label: 'Editing' },
      { value: 'suggesting', label: 'Suggesting' },
    ]}
    size="small"
    value={suggesting ? 'suggesting' : 'editing'}
  />
)

export const ShowChangesSwitch = (): ReactNode => {
  const { view, state } = useWax()
  const visible = !changesHidden(state)

  const toggle = (checked: boolean): void => {
    if (view) setChangesVisible(checked)(view.state, view.dispatch)
  }

  return (
    <SwitchArea onMouseDown={(event): void => event.preventDefault()}>
      <Switch
        aria-label="Show suggestions"
        checked={visible}
        label="Show suggestions"
        onChange={toggle}
        size="small"
      />
    </SwitchArea>
  )
}

type ChangeNavigatorProps = {
  className?: string
}

const plural = (count: number): string =>
  count === 1 ? '1 change' : `${count} changes`

export const ChangeNavigator = ({
  className,
}: ChangeNavigatorProps): ReactNode => {
  const { state } = useWax()
  const count = findTrackedChanges(state.doc).length

  return (
    <NavigatorWrapper aria-label="Changes" className={className} role="group">
      <Count aria-live="polite">{plural(count)}</Count>
      <CommandButton
        command={goToPreviousChange}
        icon={<ChevronLeft />}
        target="main"
        title="Previous change"
      />
      <CommandButton
        command={goToNextChange}
        icon={<ChevronRight />}
        target="main"
        title="Next change"
      />
    </NavigatorWrapper>
  )
}
