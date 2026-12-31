import { useState } from 'react'

const read = (key: string, initial: boolean): boolean => {
  try {
    const stored = localStorage.getItem(key)
    return stored === null ? initial : stored === 'true'
  } catch {
    return initial
  }
}

const useStoredToggle = (
  key: string,
  initial: boolean,
): [boolean, () => void] => {
  const [value, setValue] = useState(() => read(key, initial))

  const toggle = (): void => {
    const next = !value
    setValue(next)

    try {
      localStorage.setItem(key, String(next))
    } catch {
      // ignore
    }
  }

  return [value, toggle]
}

export default useStoredToggle
