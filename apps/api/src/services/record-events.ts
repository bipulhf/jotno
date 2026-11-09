/** Hooks run after a record changes (search indexing in phase 4, etc.). */
type Hook = (recordId: string, kind: 'saved' | 'deleted') => Promise<void>
const hooks: Hook[] = []
export function onRecordChange(hook: Hook): void {
  hooks.push(hook)
}
export async function recordChanged(recordId: string, kind: 'saved' | 'deleted' = 'saved'): Promise<void> {
  for (const h of hooks) await h(recordId, kind)
}
