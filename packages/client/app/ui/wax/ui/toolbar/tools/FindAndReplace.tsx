import { useEffect, useState, type ReactNode } from 'react'
import { Checkbox, Input, Popover } from 'antd'
import styled from 'styled-components'
import { grid, th } from '@coko/client'
import { Search } from '../../../../base/Icons'

import Button from '../../../../shared/Button'
import ButtonGroup from '../../../../shared/ButtonGroup'
import { useWax } from '../../../editor'
import {
  getMatches,
  isCurrentMatch,
  replaceAll,
  replaceMatch,
  selectMatch,
  setSearch,
} from '../../../features/findAndReplace'

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  min-width: ${grid(60)};
`

const Count = styled.span`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
`

const FindAndReplace = (): ReactNode => {
  const { view, state } = useWax()
  const matches = getMatches(state)
  const count = matches.length
  const index = matches.findIndex(match => isCurrentMatch(state, match))
  const [open, setOpen] = useState(false)
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [matchCase, setMatchCase] = useState(false)

  useEffect(() => {
    if (!view) return
    setSearch({ text: open ? find : '', matchCase })(view.state, view.dispatch)
  }, [view, open, find, matchCase])

  const go = (step: 1 | -1): void => {
    if (!view || !count) return
    const start = index < 0 && step === -1 ? count : index
    selectMatch((start + step + count) % count)(view.state, view.dispatch)
  }

  const replaceCurrent = (): void => {
    if (!view) return
    if (index < 0) {
      go(1)
      return
    }

    replaceMatch(index, replace)(view.state, view.dispatch)
    const left = getMatches(view.state).length
    if (left) selectMatch(index % left)(view.state, view.dispatch)
  }

  const replaceEvery = (): void => {
    if (view) replaceAll(replace)(view.state, view.dispatch)
  }

  const content = (
    <Panel>
      <Input
        aria-label="Find"
        onChange={(event): void => setFind(event.target.value)}
        onPressEnter={(): void => go(1)}
        placeholder="Find"
        suffix={<Count>{find ? `${index + 1} / ${count}` : null}</Count>}
        value={find}
      />
      <Input
        aria-label="Replace with"
        onChange={(event): void => setReplace(event.target.value)}
        placeholder="Replace with"
        value={replace}
      />
      <Checkbox
        checked={matchCase}
        onChange={(event): void => setMatchCase(event.target.checked)}
      >
        Match case
      </Checkbox>
      <ButtonGroup justify="right">
        <Button disabled={!count} onClick={(): void => go(-1)} size="small">
          Previous
        </Button>
        <Button disabled={!count} onClick={(): void => go(1)} size="small">
          Next
        </Button>
        <Button disabled={!count} onClick={replaceCurrent} size="small">
          Replace
        </Button>
        <Button
          disabled={!count}
          onClick={replaceEvery}
          size="small"
          type="primary"
        >
          Replace all
        </Button>
      </ButtonGroup>
    </Panel>
  )

  return (
    <Popover
      content={content}
      onOpenChange={setOpen}
      open={open}
      trigger="click"
    >
      <Button
        aria-label="Find and replace"
        icon={<Search />}
        size="small"
        title="Find and replace"
        type="text"
      />
    </Popover>
  )
}

export default FindAndReplace
