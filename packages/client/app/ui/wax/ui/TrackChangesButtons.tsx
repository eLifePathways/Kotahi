import type { ReactNode } from 'react'
import { Check, Close } from '../../base/Icons'

import CommandButton from './CommandButton'
import {
  acceptTrackChanges,
  rejectTrackChanges,
  type TrackingUser,
  type TrackPermissions,
} from '../features/trackChanges'

type TrackChangesButtonsProps = {
  user: TrackingUser
  permissions: TrackPermissions
}

const hasSelection = (state: { selection: { empty: boolean } }): boolean =>
  !state.selection.empty

export const AcceptChangesButton = ({
  user,
  permissions,
}: TrackChangesButtonsProps): ReactNode => (
  <CommandButton
    command={acceptTrackChanges(user, permissions)}
    icon={<Check />}
    isEnabled={hasSelection}
    title="Accept changes in selection"
  />
)

export const RejectChangesButton = ({
  user,
  permissions,
}: TrackChangesButtonsProps): ReactNode => (
  <CommandButton
    command={rejectTrackChanges(user, permissions)}
    icon={<Close />}
    isEnabled={hasSelection}
    title="Reject changes in selection"
  />
)
