import { headlineSkills } from '@/content/skills'

/** Drifts sideways as the page scrolls. It never moves on its own, so it needs
 *  no pause control. */
export function Marquee() {
  return (
    <div className="overflow-hidden border-y border-border py-4 md:py-7">
      <ul aria-label="Core technologies" className="marquee-track flex w-max">
        {headlineSkills.map((skill) => (
          <li
            key={skill}
            className="flex items-center whitespace-nowrap font-display text-xl font-medium uppercase tracking-tight md:text-3xl"
          >
            {skill}
            <span aria-hidden="true" className="px-6 text-lime">
              ✳
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
