import { expect, test } from 'bun:test'
import { normalizeName } from './normalize'

test.each([
  ['Dr. Abdur Rahman', 'abdur rahman'],
  ['Prof. Dr. Farhana Ahmed', 'farhana ahmed'],
  ['ডা. রহমান', 'রহমান'],
  ['ডাঃ রহমান', 'রহমান'],
  ['Popular Diagnostic Centre Ltd.', 'popular diagnostic centre ltd'],
  ['  Labaid  (Dhanmondi) ', 'labaid dhanmondi'],
])('%s', (a, b) => expect(normalizeName(a)).toBe(b))
