export type MemberTestDto = {
  key: string
  name: string
  nameBn: string | null
  latest: { date: string; valueText: string; unit: string | null; flag: string; recordId: string } | null
  count: number
  /** Last values, oldest first (canonical unit when known). */
  spark: number[]
}

export type MedicationDto = {
  id: string
  recordId: string
  recordType: string
  name: string
  /** As printed, e.g. "Tab. Osartil 50 mg". */
  rawText: string
  generic: string | null
  strength: string | null
  dosePattern: string | null
  timing: string
  startDate: string
  endDate: string | null
  isContinuing: boolean
  stoppedOn: string | null
  doctorName: string | null
  canEdit: boolean
}
export type MedicinesDto = { current: MedicationDto[]; past: { generic: string; items: MedicationDto[] }[] }

/** `waiting`: an earlier dose of the same vaccine isn't given yet, so this one follows it. */
export type VaccineDoseStatus = 'done' | 'due' | 'overdue' | 'upcoming' | 'waiting'
export type VaccineDoseDto = {
  scheduleItemId: string
  vaccineCode: string
  doseNumber: number
  label: { en: string; bn: string }
  dueDate: string
  status: VaccineDoseStatus
  given: { date: string; place: string | null; recordId: string | null } | null
}
export type VaccinesDto = {
  canTrack: boolean
  tracking: boolean
  schedule: VaccineDoseDto[]
  other: {
    id: string
    name: string
    doseNumber: number
    givenOn: string
    place: string | null
    nextDueOn: string | null
    recordId: string | null
  }[]
}

export type SpendingDto = {
  from: string
  to: string
  total: number
  thisMonth: number
  thisYear: number
  byMonth: { month: string; total: number }[]
  byMember: { memberId: string; name: string; colorIndex: number; total: number }[]
  byCategory: { category: string; total: number }[]
  byEpisode: { episodeId: string; title: string; total: number }[]
  claimable: {
    total: number
    bills: { recordId: string; title: string; date: string | null; amount: number; memberName: string }[]
  }
  reimbursed: number
}

export type DirectoryEntryDto = {
  id: string
  name: string
  specialty: string | null
  visits: number
  lastVisit: string | null
  members: string[]
}

export type ComingUpDto = {
  items: (
    | { kind: 'follow_up'; date: string; memberId: string; text: string | null; recordId: string }
    | {
        kind: 'vaccine'
        date: string
        memberId: string
        label: { en: string; bn: string }
        status: 'due' | 'overdue' | 'upcoming'
      }
  )[]
}
