import { adsManager } from './case-studies/ads-manager'
import { hive } from './case-studies/hive'
import { minvo } from './case-studies/minvo'
import { storytime } from './case-studies/storytime'
import type { CaseStudy, Project } from './types'

/** In display order. Each one gets a page at /work/<slug>. */
export const caseStudies: CaseStudy[] = [hive, adsManager, minvo, storytime]

export const projects: Project[] = [
  {
    name: 'Lapoire',
    kind: 'E-commerce',
    description:
      'E-commerce platform for a dessert and pastry brand. Browse, customize, and order online.',
    tags: ['Next.js', 'TypeScript', 'GraphQL'],
    href: 'https://lapoire.online/',
  },
  {
    name: 'Etoile',
    kind: 'E-commerce',
    description:
      'E-commerce store for an Egyptian patisserie brand, selling oriental and western sweets, gateaux, and kunafa.',
    tags: ['Next.js', 'TypeScript', 'REST APIs'],
    href: 'https://etoileeg.online/',
  },
  {
    name: 'Concrete',
    kind: 'E-commerce',
    description:
      'E-commerce storefront for a premium fashion label, built for a fast and fluid browsing experience.',
    tags: ['Next.js', 'TypeScript', 'Redux Toolkit'],
    href: 'https://concrete.store/',
  },
  {
    name: 'Imtenan',
    kind: 'E-commerce',
    description:
      'Official e-commerce site for a natural health brand: supplements, organic foods, and wellness products.',
    tags: ['React', 'Next.js'],
    href: 'https://www.imtenan.com/',
  },
  {
    name: 'Almorshedy',
    kind: 'E-commerce',
    description:
      'Multi-category e-commerce store with search, filtering, and full checkout.',
    tags: ['Next.js', 'TypeScript', 'Redux Toolkit'],
    href: 'https://almorshedymarts.net/',
  },
  {
    name: 'Poultry Finder',
    kind: 'Marketplace',
    description:
      'Two-sided online marketplace connecting poultry buyers and sellers.',
    tags: ['Next.js', 'TypeScript', 'REST APIs'],
    href: 'https://www.poultryfinder.com/',
  },
  {
    name: 'Mishkatnour ERP',
    kind: 'Business systems',
    description:
      'Internal ERP for a foundation, covering accounting, inventory and HR operations.',
    tags: ['Laravel', 'MySQL', 'React'],
  },
  {
    name: 'F&D HR system',
    kind: 'Business systems',
    description:
      'Internal HR management system that automated employee records and workflows.',
    tags: ['Laravel', 'Next.js', 'MySQL'],
  },
  {
    name: 'Pico Agriculture',
    kind: 'Corporate and non-profit',
    description:
      'Corporate site for an agricultural technology company, showcasing farming solutions and sustainable practices.',
    tags: ['React', 'Next.js'],
    href: 'https://picoagriculture.com/',
  },
  {
    name: 'F&D Engineering',
    kind: 'Corporate and non-profit',
    description:
      'Corporate site for an engineering and construction firm, presenting services and completed projects.',
    tags: ['React', 'Next.js'],
  },
  {
    name: 'Mishkat Nour',
    kind: 'Corporate and non-profit',
    description:
      'Bilingual website for a cultural and educational foundation supporting creative and social initiatives.',
    tags: ['React', 'Next.js'],
    href: 'https://www.mishkatnour.org/ar',
  },
]
