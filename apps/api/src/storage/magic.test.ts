import { expect, test } from 'bun:test'
import { sniffMime } from './magic'

const bytes = (...n: number[]) => new Uint8Array(n)

test('sniff types', () => {
  expect(sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
  expect(sniffMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png')
  expect(sniffMime(new TextEncoder().encode('RIFF\x00\x00\x00\x00WEBPVP8 '))).toBe('image/webp')
  expect(sniffMime(new TextEncoder().encode('%PDF-1.7'))).toBe('application/pdf')
  expect(sniffMime(new TextEncoder().encode('<html><script>'))).toBeNull()
  expect(sniffMime(bytes())).toBeNull()
})
