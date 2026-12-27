import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const base =
  'inline-flex min-h-12 items-center justify-center rounded-full px-6 text-sm font-medium transition-colors'

const variants = {
  primary: 'bg-lime text-background hover:bg-foreground',
  secondary: 'border border-subtle text-foreground hover:border-lime hover:text-lime',
}

type ActionLinkProps = {
  href: string
  children: ReactNode
  variant?: keyof typeof variants
}

export function ActionLink({ href, children, variant = 'primary' }: ActionLinkProps) {
  return (
    <Link href={href} className={cn(base, variants[variant])}>
      {children}
    </Link>
  )
}
