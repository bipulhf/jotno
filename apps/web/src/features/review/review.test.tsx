import type { ReviewDraft } from '@jotno/shared/types/review'
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { renderWithI18n } from '../../../test/render'
import { MedicineEditor } from '../records/MedicineEditor'
import { ReviewBanners } from './ReviewBanners'
import { stateFromDraft } from './review-state'

const draft: ReviewDraft = {
  type: 'prescription',
  typeOverridden: false,
  modelType: 'prescription',
  recordDate: null,
  documentDateRaw: '০৫/১১/২৬',
  title: 'Dr. Rahman',
  patientName: 'Rahima Begum',
  doctorName: 'Dr. Rahman',
  doctorSpecialty: null,
  facilityName: null,
  doctorMatch: null,
  facilityMatch: null,
  complaints: [],
  diagnoses: [],
  advisedTests: [],
  followUpText: null,
  followUpDays: null,
  followUpDate: null,
  medicines: [
    { rawText: 'Xyzolin 10', timing: 'none', isContinuing: false, confidence: 0.5, matched: false, suggestions: [] },
  ],
  tests: [],
  bill: null,
  summary: null,
  fieldConfidence: { documentDate: 0.6 },
  checks: [
    { path: 'documentDate', kind: 'field' },
    { path: 'medicines.0', kind: 'medicine', index: 0 },
  ],
  warnings: {
    nameMismatch: { docName: 'Rahima Begum' },
    allergies: [{ allergy: 'Penicillin', medicine: 'Moxacil', via: 'class', className: 'penicillin' }],
    unreadable: [],
    pagesNotRead: 2,
  },
}

describe('ReviewBanners', () => {
  test('lists checks as jump links and shows warnings', () => {
    const onJump = vi.fn()
    const onChangeMember = vi.fn()
    renderWithI18n(
      <ReviewBanners
        draft={draft}
        memberName="Ammu"
        labelFor={(p) => `L:${p}`}
        onJump={onJump}
        onChangeMember={onChangeMember}
        onRevertType={() => {}}
      />,
    )
    expect(screen.getByText('Please check these 2 items')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'L:medicines.0' }))
    expect(onJump).toHaveBeenCalledWith('medicines.0')
    expect(screen.getByRole('alert')).toHaveTextContent('Moxacil may not be safe: Ammu is allergic to Penicillin.')
    expect(screen.getByText(/“Rahima Begum”/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Change member' }))
    expect(onChangeMember).toHaveBeenCalled()
    expect(screen.getByText(/2 pages were saved but not read/)).toBeInTheDocument()
  })
})

describe('MedicineEditor', () => {
  test('suggestions pick a drug; slot toggles write the dose pattern', () => {
    const onChange = vi.fn()
    renderWithI18n(
      <MedicineEditor
        index={0}
        value={{
          rawText: 'Seclo',
          timing: 'none',
          isContinuing: false,
          dosePattern: '1+0+1',
          suggestions: [
            { id: 'd1', brandName: 'Seclo', genericName: 'Omeprazole', strength: '20 mg', form: 'capsule', score: 0.7 },
          ],
        }}
        onChange={onChange}
        onRemove={() => {}}
        needsCheck
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /^Seclo 20 mg/ }))
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ drugId: 'd1', generic: 'Omeprazole', matched: true }),
    )
    expect(screen.getByRole('button', { name: 'Morning' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Noon' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Noon' }))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ dosePattern: '1+1+1' }))
  })
})

describe('stateFromDraft', () => {
  test('maps the draft into editable form state', () => {
    const s = stateFromDraft(draft, 'm1')
    expect(s).toMatchObject({ memberId: 'm1', type: 'prescription', doctorName: 'Dr. Rahman' })
    expect(s.medicines[0]?.rawText).toBe('Xyzolin 10')
  })
})
