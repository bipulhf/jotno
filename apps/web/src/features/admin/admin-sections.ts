import {
  Banknote,
  BarChart3,
  Bot,
  Bug,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  type LucideIcon,
  Pill,
  Settings2,
  Syringe,
  UserRound,
  Users,
} from 'lucide-react'

/** Each area of the panel has one brand pastel; its pages share the icon chip colour in the nav and header. */
export type SectionTone = 'overview' | 'people' | 'money' | 'reference' | 'system'

export const TONE_CHIP: Record<SectionTone, string> = {
  overview: 'bg-tint text-violet',
  people: 'bg-lilac text-on-accent',
  money: 'bg-sun text-on-accent',
  reference: 'bg-lime text-on-accent',
  system: 'bg-peach text-on-accent',
}

export type NavKey =
  | 'dashboard'
  | 'analytics'
  | 'users'
  | 'families'
  | 'payments'
  | 'plans'
  | 'drugs'
  | 'labTests'
  | 'vaccines'
  | 'ai'
  | 'jobs'
  | 'bugs'

export type NavItem = { to: string; key: NavKey; icon: LucideIcon; exact?: boolean }
export type NavGroup = { key: SectionTone; items: NavItem[] }

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'overview',
    items: [
      { to: '/admin', key: 'dashboard', icon: LayoutDashboard, exact: true },
      { to: '/admin/analytics', key: 'analytics', icon: BarChart3 },
    ],
  },
  {
    key: 'people',
    items: [
      { to: '/admin/users', key: 'users', icon: UserRound },
      { to: '/admin/families', key: 'families', icon: Users },
    ],
  },
  {
    key: 'money',
    items: [
      { to: '/admin/payments', key: 'payments', icon: Banknote },
      { to: '/admin/plans', key: 'plans', icon: Settings2 },
    ],
  },
  {
    key: 'reference',
    items: [
      { to: '/admin/drugs', key: 'drugs', icon: Pill },
      { to: '/admin/lab-tests', key: 'labTests', icon: FlaskConical },
      { to: '/admin/vaccines', key: 'vaccines', icon: Syringe },
    ],
  },
  {
    key: 'system',
    items: [
      { to: '/admin/ai-usage', key: 'ai', icon: Bot },
      { to: '/admin/jobs', key: 'jobs', icon: ListChecks },
      { to: '/admin/bugs', key: 'bugs', icon: Bug },
    ],
  },
]

export const isActive = (item: NavItem, path: string) =>
  item.exact ? path === item.to || path === `${item.to}/` : path.startsWith(item.to)

/** The nav item (and its group's tone) the current path belongs to. */
export function sectionFor(path: string): { item: NavItem; tone: SectionTone } {
  for (const g of NAV_GROUPS) {
    const item = g.items.find((i) => isActive(i, path))
    if (item) return { item, tone: g.key }
  }
  return { item: NAV_GROUPS[0]!.items[0]!, tone: 'overview' }
}
