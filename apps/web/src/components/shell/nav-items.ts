import { FolderOpen, House, type LucideIcon, MessageCircleQuestion, Users } from 'lucide-react'

export type NavItem = { key: 'home' | 'records' | 'ask' | 'family'; to: string; icon: LucideIcon; exact?: boolean }

export const NAV_ITEMS: NavItem[] = [
  { key: 'home', to: '/app', icon: House, exact: true },
  { key: 'records', to: '/app/records', icon: FolderOpen },
  { key: 'ask', to: '/app/ask', icon: MessageCircleQuestion },
  { key: 'family', to: '/app/family', icon: Users },
]
