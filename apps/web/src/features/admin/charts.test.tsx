import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { dayBars, monthBars } from './analytics-format'
import { BarChart, ShareBars } from './charts'

describe('admin charts', () => {
  test('bar chart: a hidden table carries every value; the bars themselves are hidden from screen readers', () => {
    const data = monthBars(
      [
        { month: '2026-10', users: 3, families: 2 },
        { month: '2026-11', users: 5, families: 4 },
      ],
      'en',
      (r) => r.users,
      (r) => [String(r.families)],
    )
    render(
      <BarChart
        title="New users per month"
        data={data}
        format={String}
        headers={['Month', 'Users']}
        extraHeaders={['Families']}
        emptyText="Nothing"
      />,
    )
    const table = screen.getByRole('table', { name: 'New users per month' })
    const rows = within(table).getAllByRole('row')
    expect(rows.map((r) => r.textContent)).toEqual(['MonthUsersFamilies', 'October 202632', 'November 202654'])
    expect(screen.getByRole('figure')).toHaveAccessibleName('New users per month')
  })

  test('bar chart with only zeros says so instead of drawing empty bars', () => {
    render(
      <BarChart
        title="Revenue"
        data={dayBars([{ date: '2026-11-09' }], 'bn', () => 0)}
        format={String}
        headers={['Date', 'Amount']}
        emptyText="এই সময়ে কিছু নেই"
      />,
    )
    expect(screen.getByText('এই সময়ে কিছু নেই')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('৯ নভেম্বর ২০২৬')).toBeInTheDocument()
  })

  test('share bars list each label with its value as text', () => {
    render(
      <ShareBars
        emptyText="Nothing"
        rows={[
          { key: 'free', label: 'Free', value: 8, display: '8' },
          { key: 'plus', label: 'Plus', value: 2, display: '2' },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem')
    expect(items.map((i) => i.textContent)).toEqual(['Free8', 'Plus2'])
  })
})
