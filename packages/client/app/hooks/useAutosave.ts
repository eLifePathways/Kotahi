import { useEffect, useLayoutEffect, useState } from 'react'
import { debounce } from 'lodash'

import type { SaveState } from '../ui/wax/ui/SaveStatus'

export type AutosaveStatus = {
  status: SaveState
  savedAt?: Date
  retry: () => void
}

export type Autosave<T> = AutosaveStatus & {
  save: (value: T) => void
  flush: () => void
}

type Saver<T> = {
  setSaveValue: (saveValue: (value: T) => Promise<unknown>) => void
  save: (value: T) => void
  flush: () => void
  retry: () => void
}

const createSaver = <T>(
  delay: number,
  onStatus: (status: SaveState) => void,
  onSaved: (date: Date) => void,
): Saver<T> => {
  let saveValue: (value: T) => Promise<unknown> = () => Promise.resolve()
  let pending: { value: T } | null = null
  let changes = 0
  let queue: Promise<void> = Promise.resolve()

  const runSave = async (value: T, change: number): Promise<void> => {
    try {
      await saveValue(value)
    } catch {
      if (changes === change) onStatus('error')
      return
    }

    if (changes !== change) return
    pending = null
    onStatus('saved')
    onSaved(new Date())
  }

  const run = debounce((): void => {
    if (!pending) return
    const { value } = pending
    const change = changes
    onStatus('saving')
    queue = queue.then(() => runSave(value, change))
  }, delay)

  return {
    setSaveValue: (next): void => {
      saveValue = next
    },
    save: (value): void => {
      pending = { value }
      changes += 1
      onStatus('unsaved')
      run()
    },
    flush: (): void => {
      run.flush()
    },
    retry: (): void => {
      run()
      run.flush()
    },
  }
}

/**
 * Saves the latest value after `delay` ms without changes, one save at a
 * time, and reports whether the latest value has been saved. Pending saves
 * run straight away when the page is hidden or the component unmounts.
 */
const useAutosave = <T>(
  saveValue: (value: T) => Promise<unknown>,
  delay = 500,
): Autosave<T> => {
  const [status, setStatus] = useState<SaveState>('saved')
  const [savedAt, setSavedAt] = useState<Date>()

  const [saver] = useState(() => createSaver<T>(delay, setStatus, setSavedAt))

  useLayoutEffect(() => {
    saver.setSaveValue(saveValue)
  })

  useEffect(() => {
    window.addEventListener('pagehide', saver.flush)

    return (): void => {
      window.removeEventListener('pagehide', saver.flush)
      saver.flush()
    }
  }, [saver])

  return {
    status,
    savedAt,
    save: saver.save,
    flush: saver.flush,
    retry: saver.retry,
  }
}

const statusOrder: SaveState[] = ['error', 'saving', 'unsaved', 'saved']

/** One status for several autosaves: the least saved one wins. */
export const combineAutosave = (
  ...autosaves: AutosaveStatus[]
): AutosaveStatus => {
  const times = autosaves.flatMap(a => (a.savedAt ? [a.savedAt.getTime()] : []))

  return {
    status:
      statusOrder.find(s => autosaves.some(a => a.status === s)) ?? 'saved',
    savedAt: times.length ? new Date(Math.max(...times)) : undefined,
    retry: (): void => autosaves.forEach(a => a.retry()),
  }
}

export default useAutosave
