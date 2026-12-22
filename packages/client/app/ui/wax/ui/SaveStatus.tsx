import type { ReactNode } from 'react'
import styled, { css, type RuleSet } from 'styled-components'
import { grid, th } from '@coko/client'

import { Check, Warning } from '../../base/Icons'
import Button from '../../shared/Button'
import Spinner from '../../shared/Spinner'

export type SaveState = 'unsaved' | 'saving' | 'saved' | 'error'

type SaveStatusProps = {
  status: SaveState
  savedAt?: Date
  onRetry?: () => void
  className?: string
}

const Wrapper = styled.span<{ $error: boolean }>`
  align-items: center;
  color: ${th('colorTextMuted')};
  display: inline-flex;
  font-size: ${th('fontSizeBaseSmall')};
  gap: ${grid(1)};
  white-space: nowrap;

  ${(props): RuleSet | false =>
    props.$error &&
    css`
      color: ${th('colorError')};
    `}
`

const Icon = styled.span`
  display: inline-flex;
`

const Announcement = styled.span`
  clip-path: inset(50%);
  height: 1px;
  overflow: hidden;
  position: absolute;
  white-space: nowrap;
  width: 1px;
`

const formatTime = (date: Date): string =>
  date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

const labels: Record<SaveState, string> = {
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  saved: 'Saved',
  error: "Couldn't save",
}

const icons: Record<SaveState, ReactNode> = {
  unsaved: null,
  saving: <Spinner size={3} />,
  saved: <Check />,
  error: <Warning />,
}

const announcements: Partial<Record<SaveState, string>> = {
  saved: 'All changes saved',
  error: "Couldn't save your changes",
}

const SaveStatus = ({
  status,
  savedAt,
  onRetry,
  className,
}: SaveStatusProps): ReactNode => (
  <Wrapper
    $error={status === 'error'}
    className={className}
    title={savedAt ? `Last saved at ${formatTime(savedAt)}` : undefined}
  >
    <Icon aria-hidden>{icons[status]}</Icon>
    <span>{labels[status]}</span>
    {status === 'error' && onRetry ? (
      <Button
        color="danger"
        danger
        onClick={onRetry}
        size="small"
        variant="text"
      >
        Retry
      </Button>
    ) : null}
    <Announcement aria-live="polite" role="status">
      {announcements[status] ?? ''}
    </Announcement>
  </Wrapper>
)

export default SaveStatus
