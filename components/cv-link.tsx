import { profile } from '@/content/profile'
import { cn } from '@/lib/utils'

export function CvLink({ className }: { className?: string }) {
  return (
    <a
      href={profile.cv.href}
      download={profile.cv.fileName}
      className={cn(
        'group inline-flex min-h-12 items-center gap-3 text-sm',
        className,
      )}
    >
      <span className="font-medium underline decoration-subtle underline-offset-8 transition-colors group-hover:text-lime group-hover:decoration-lime">
        Download CV
      </span>
      <span className="text-subtle">PDF, {profile.cv.edition}</span>
    </a>
  )
}
