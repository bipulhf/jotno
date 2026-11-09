/** `bun run eval:chat` — live only (05 §9). Implemented with the chat model in phase 4; skips without keys. */
if (!process.env.ANTHROPIC_API_KEY) {
  console.log('eval:chat skipped — set ANTHROPIC_API_KEY to run it.')
  process.exit(0)
}
console.log('eval:chat: see phase 4 implementation')
