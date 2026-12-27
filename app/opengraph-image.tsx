import { profile } from '@/content/profile'
import { ogImage, ogSize } from '@/lib/og-image'

export const alt = `${profile.name}, ${profile.title}`
export const size = ogSize
export const contentType = 'image/png'

export default function Image() {
  return ogImage(profile.name, profile.title)
}
