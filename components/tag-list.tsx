import { cn } from '@/lib/utils'

export function TagList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {items.map((item) => (
        <li
          key={item}
          className="rounded-full border border-border px-3 py-1 text-xs text-muted"
        >
          {item}
        </li>
      ))}
    </ul>
  )
}
