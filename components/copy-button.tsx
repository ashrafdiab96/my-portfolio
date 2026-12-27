'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

type CopyButtonProps = {
  text: string
  label: string
  /** Names what is copied when the label alone is ambiguous. */
  subject?: string
  className?: string
}

const messages = { idle: '', copied: 'Copied', failed: 'Could not copy' }

export function CopyButton({ text, label, subject, className }: CopyButtonProps) {
  const [state, setState] = useState<keyof typeof messages>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
    timer.current = setTimeout(() => setState('idle'), 2500)
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'inline-flex min-h-8 cursor-pointer items-center transition-colors hover:text-lime',
        state === 'copied' && 'text-lime',
        className,
      )}
    >
      <span aria-hidden={state !== 'idle'}>{messages[state] || label}</span>
      {subject && state === 'idle' && <span className="sr-only"> {subject}</span>}
      <span role="status" className="sr-only">
        {messages[state]}
      </span>
    </button>
  )
}
