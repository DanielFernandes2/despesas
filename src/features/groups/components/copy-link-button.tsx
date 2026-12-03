'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

/** Copia o texto; se a Clipboard API falhar (ex.: http sem localhost), seleciona o campo. */
export function CopyLinkButton({
  text,
  inputId,
}: {
  text: string
  inputId: string
}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      const input = document.getElementById(inputId)
      if (input instanceof HTMLInputElement) input.select()
    }
  }

  return (
    <Button variant="secondary" onClick={copy}>
      {copied ? (
        <Check aria-hidden="true" size={18} />
      ) : (
        <Copy aria-hidden="true" size={18} />
      )}
      <span aria-live="polite">{copied ? 'Link copiado' : 'Copiar link'}</span>
    </Button>
  )
}
