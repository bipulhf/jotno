import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { renderWithI18n } from '../../../test/render'
import { Button } from './Button'
import { Checkbox } from './Checkbox'
import { FlagPill } from './FlagPill'
import { MemberAvatar } from './MemberAvatar'
import { PasswordField } from './PasswordField'
import { PhoneField } from './PhoneField'
import { PinPad } from './PinPad'
import { QuotaMeter } from './QuotaMeter'
import { RecordCard } from './RecordCard'
import { SegmentedControl } from './SegmentedControl'
import { TagInput } from './TagInput'
import { TextField } from './TextField'

describe('Button', () => {
  test('loading keeps the button disabled and shows the loading label', () => {
    renderWithI18n(
      <Button loading loadingLabel="Saving…">
        Save
      </Button>,
    )
    const b = screen.getByRole('button')
    expect(b).toBeDisabled()
    expect(b).toHaveAttribute('aria-busy', 'true')
    expect(b).toHaveTextContent('Saving…')
  })
})

describe('form fields', () => {
  test('label is associated and error is announced and linked', () => {
    renderWithI18n(<TextField label="Name" error="Enter your name" hint="As on your NID" />)
    const input = screen.getByLabelText('Name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your name')
    expect(input.getAttribute('aria-describedby')).toContain('-err')
    expect(input.getAttribute('aria-describedby')).toContain('-hint')
  })
  test('password toggle shows and hides', async () => {
    renderWithI18n(<PasswordField label="Password" />)
    const input = screen.getByLabelText('Password')
    expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(input).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(input).toHaveAttribute('type', 'password')
  })
  test('phone field uses tel input and national autocomplete', () => {
    renderWithI18n(<PhoneField label="Mobile" />)
    const input = screen.getByLabelText('Mobile')
    expect(input).toHaveAttribute('type', 'tel')
    expect(input).toHaveAttribute('autocomplete', 'tel-national')
  })
  test('checkbox toggles via its sentence label', async () => {
    renderWithI18n(<Checkbox label="I agree to the terms." />)
    const box = screen.getByRole('checkbox', { name: 'I agree to the terms.' })
    await userEvent.click(screen.getByText('I agree to the terms.'))
    expect(box).toBeChecked()
  })
})

describe('FlagPill', () => {
  test('uses text, not colour alone (en)', () => {
    renderWithI18n(<FlagPill flag="high" />)
    expect(screen.getByText('High')).toBeInTheDocument()
  })
  test('bn label', () => {
    renderWithI18n(<FlagPill flag="low" />, 'bn')
    expect(screen.getByText('কম')).toBeInTheDocument()
  })
})

describe('MemberAvatar', () => {
  test('initials fallback and accessible name when not decorative', () => {
    renderWithI18n(<MemberAvatar name="Bipul Hasan" colorIndex={1} decorative={false} />)
    expect(screen.getByText('BH')).toBeInTheDocument()
    expect(screen.getByText('Bipul Hasan')).toHaveClass('sr-only')
  })
})

describe('PinPad', () => {
  test('completes after N digits and supports delete', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const onComplete = vi.fn()
    renderWithI18n(<PinPad length={4} onComplete={onComplete} />)
    for (const d of ['1', '2', '9']) fireEvent.click(screen.getByRole('button', { name: d }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete last digit' }))
    fireEvent.click(screen.getByRole('button', { name: '3' }))
    fireEvent.click(screen.getByRole('button', { name: '4' }))
    await vi.advanceTimersByTimeAsync(100)
    expect(onComplete).toHaveBeenCalledWith('1234')
    vi.useRealTimers()
  })
  test('shows Bangla digits in bn', () => {
    renderWithI18n(<PinPad length={4} onComplete={() => {}} />, 'bn')
    expect(screen.getByRole('button', { name: '৫' })).toBeInTheDocument()
  })
})

describe('QuotaMeter', () => {
  test('exposes meter values and localized usage', () => {
    renderWithI18n(<QuotaMeter label="AI reads" used={18} limit={20} />)
    const m = screen.getByRole('meter', { name: 'AI reads' })
    expect(m).toHaveAttribute('aria-valuenow', '18')
    expect(screen.getByText('18 of 20 this month')).toBeInTheDocument()
  })
})

describe('SegmentedControl', () => {
  test('radio semantics', async () => {
    const onChange = vi.fn()
    renderWithI18n(
      <SegmentedControl
        label="Mode"
        value="chat"
        onChange={onChange}
        segments={[
          { value: 'chat', label: 'Chat' },
          { value: 'results', label: 'Results' },
        ]}
      />,
    )
    expect(screen.getByRole('radio', { name: 'Chat' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(screen.getByRole('radio', { name: 'Results' }))
    expect(onChange).toHaveBeenCalledWith('results')
  })
})

describe('RecordCard', () => {
  test('renders title, member, date and chips', () => {
    renderWithI18n(
      <RecordCard
        kind="bill"
        title="Popular Diagnostic bill"
        memberName="Ammu"
        colorIndex={3}
        dateLabel="9 Nov 2026"
        privateLabel="Private"
      />,
    )
    expect(screen.getByText('Popular Diagnostic bill')).toBeInTheDocument()
    expect(screen.getByText('Ammu')).toBeInTheDocument()
    expect(screen.getByText('Private')).toBeInTheDocument()
  })
})

function TagHarness({ initial = '' }: { initial?: string }) {
  const [v, setV] = useState(initial)
  return (
    <>
      <TagInput label="Diagnosis" value={v} onChange={setV} />
      <output data-testid="value">{v}</output>
    </>
  )
}

describe('TagInput', () => {
  test('Enter and commas add tags; the remove button and Backspace take them out', async () => {
    const user = userEvent.setup()
    renderWithI18n(<TagHarness initial="DL" />)
    const box = screen.getByLabelText('Diagnosis')
    await user.type(box, 'HTN{Enter}')
    await user.type(box, 'DM, Headache,')
    expect(screen.getByTestId('value').textContent).toBe('DL\nHTN\nDM\nHeadache')
    await user.click(screen.getByRole('button', { name: /HTN/ }))
    expect(screen.getByTestId('value').textContent).toBe('DL\nDM\nHeadache')
    await user.type(box, '{Backspace}')
    expect(screen.getByTestId('value').textContent).toBe('DL\nDM')
    expect(box).toHaveValue('Headache')
  })
  test('a duplicate is not added twice', async () => {
    const user = userEvent.setup()
    renderWithI18n(<TagHarness initial="FBS" />)
    await user.type(screen.getByLabelText('Diagnosis'), 'fbs{Enter}')
    expect(screen.getByTestId('value').textContent).toBe('FBS')
  })
})
