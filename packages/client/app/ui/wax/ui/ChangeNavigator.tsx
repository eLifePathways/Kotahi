import { useMemo, type ReactNode } from 'react'
import styled from 'styled-components'
import { th } from '@coko/client'
import { Selection } from 'prosemirror-state'

import { ChevronLeft, ChevronRight } from '../../base/Icons'
import { useWax } from '../editor'
import {
  changeAt,
  findTrackedChanges,
  type TrackedChange,
} from '../features/trackChanges'
import ToolbarButton from './ToolbarButton'

type ChangeNavigatorProps = {
  className?: string
}

const Wrapper = styled.span`
  align-items: center;
  display: inline-flex;
`

const Count = styled.span`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
`

const plural = (count: number): string =>
  count === 1 ? '1 change' : `${count} changes`

const ChangeNavigator = ({ className }: ChangeNavigatorProps): ReactNode => {
  const { view, state } = useWax()
  const { doc } = state

  const changes = useMemo(
    () => [...findTrackedChanges(doc)].sort((a, b) => a.from - b.from),
    [doc],
  )

  const go = (step: 1 | -1): void => {
    if (!view || !changes.length) return
    const { state: current } = view
    const pos = current.selection.from
    const here = changeAt(current)

    const index = here
      ? changes.findIndex(
          change =>
            change.from === here.from &&
            change.to === here.to &&
            change.type === here.type,
        )
      : -1

    let target: TrackedChange | undefined

    if (index >= 0) {
      target = changes[(index + step + changes.length) % changes.length]
    } else if (step === 1) {
      target = changes.find(change => change.from > pos) || changes[0]
    } else {
      target =
        [...changes].reverse().find(change => change.from < pos) ||
        changes[changes.length - 1]
    }

    const inside = target.block ? target.from + 1 : target.from
    const selection = Selection.near(current.doc.resolve(inside))

    view.dispatch(current.tr.setSelection(selection).scrollIntoView())
    view.focus()
  }

  return (
    <Wrapper aria-label="Changes" className={className} role="group">
      <Count aria-live="polite">{plural(changes.length)}</Count>
      <ToolbarButton
        disabled={!changes.length}
        icon={<ChevronLeft />}
        onClick={(): void => go(-1)}
        title="Previous change"
      />
      <ToolbarButton
        disabled={!changes.length}
        icon={<ChevronRight />}
        onClick={(): void => go(1)}
        title="Next change"
      />
    </Wrapper>
  )
}

export default ChangeNavigator
