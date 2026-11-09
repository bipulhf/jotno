export type Role = 'owner' | 'admin' | 'member' | 'profile'

/** Who is acting. Built once per request from the session. */
export type Actor = {
  userId: string
  familyId: string
  memberId: string
  role: Role
  isPlatformAdmin: boolean
  locale: 'bn' | 'en'
}

export const isFamilyAdmin = (a: Pick<Actor, 'role'>) => a.role === 'owner' || a.role === 'admin'
