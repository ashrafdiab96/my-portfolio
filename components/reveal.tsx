import type { ElementType, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type RevealProps = {
  children: ReactNode
  as?: ElementType
  className?: string
}

/** Scroll-linked entrance, done entirely in CSS (see `.reveal` in globals.css). */
export function Reveal({ children, as: Tag = 'div', className }: RevealProps) {
  return <Tag className={cn('reveal', className)}>{children}</Tag>
}
