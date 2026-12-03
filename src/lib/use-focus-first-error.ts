'use client'

import { useEffect, useRef } from 'react'
import type { FormState } from './form-state'

/** Depois de um envio com erro de campo, leva o foco ao primeiro campo inválido. */
export function useFocusFirstError(state: FormState) {
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.status !== 'error' || !state.fieldErrors) return
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [state])

  return formRef
}
