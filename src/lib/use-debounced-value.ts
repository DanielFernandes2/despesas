'use client'

import { useEffect, useState } from 'react'

/** O valor só "assenta" depois de `delayMs` sem mudanças (ex.: pausa na digitação). */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(id)
  }, [value, delayMs])
  return debounced
}
