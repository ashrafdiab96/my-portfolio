import { notFound } from 'next/navigation'
import { caseStudies } from '@/content/projects'
import { ogImage, ogSize } from '@/lib/og-image'

export const alt = 'Case study by Ashraf Diab'
export const size = ogSize
export const contentType = 'image/png'

export const generateStaticParams = () => caseStudies.map(({ slug }) => ({ slug }))

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const study = caseStudies.find((item) => item.slug === slug)
  if (!study) notFound()
  return ogImage(study.name, study.kind)
}
