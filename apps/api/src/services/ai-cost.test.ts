import { describe, expect, test } from 'bun:test'
import { estimateCost } from './ai'

const price = { inputPerMtokUsd: '2.0000', outputPerMtokUsd: '8.0000', cachedInputPerMtokUsd: '0.5000' }

describe('estimateCost', () => {
  test('cached input is charged at its own price, the rest of the input at the full price', () => {
    // 1,000,000 input tokens of which 600,000 came from the cache, 100,000 output
    const cost = estimateCost({ inputTokens: 1_000_000, outputTokens: 100_000, cachedTokens: 600_000 }, price)
    expect(cost).toBeCloseTo(0.4 * 2 + 0.6 * 0.5 + 0.1 * 8, 6)
  })

  test('no cached price set: cached input costs what any input costs', () => {
    const cost = estimateCost(
      { inputTokens: 1_000_000, outputTokens: 0, cachedTokens: 600_000 },
      { ...price, cachedInputPerMtokUsd: null },
    )
    expect(cost).toBeCloseTo(2, 6)
  })

  test('no cached tokens reported, or more than the input: never below zero', () => {
    expect(estimateCost({ inputTokens: 500_000, outputTokens: 0 }, price)).toBeCloseTo(1, 6)
    expect(estimateCost({ inputTokens: 100, outputTokens: 0, cachedTokens: 900 }, price)).toBeCloseTo(0.00005, 9)
  })
})
