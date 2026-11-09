import { chatMessages, chatThreads } from '@jotno/db/schema/chat'
import { clock } from '@jotno/shared/clock'
import { db } from '../db'
import { seedFamilyWithRecords } from './scenario-records'

/** `chat_history`: family_with_records + one saved Bangla chat with a list, a table and citations (screens at 320 px). */
export async function seedChatHistory() {
  const fam = await seedFamilyWithRecords()
  const r = fam.records as Record<string, string>
  const now = clock.nowMs()
  const [thread] = await db()
    .insert(chatThreads)
    .values({
      userId: fam.members.bipul.userId ?? '',
      familyId: fam.familyId,
      title: 'আম্মুর ডায়াবেটিসের অবস্থা',
      createdAt: new Date(now),
      updatedAt: new Date(now),
    })
    .returning()
  if (!thread) throw new Error('thread insert failed')
  const cite = (n: number, id: string, date: string) => ({
    n,
    recordId: id,
    recordType: 'test_report',
    recordDate: date,
    title: 'Popular Diagnostic Centre',
    memberName: 'Ammu',
  })
  await db()
    .insert(chatMessages)
    .values([
      {
        threadId: thread.id,
        role: 'user',
        content: 'আম্মুর ডায়াবেটিস গত দুই বছরে কেমন ছিল? টেবিল আকারে দেখাও।',
        createdAt: new Date(now - 60_000),
      },
      {
        threadId: thread.id,
        role: 'assistant',
        content: [
          'আম্মুর HbA1c ২০২৪ সালের ফেব্রুয়ারিতে ছিল ৮.৯% {{c:1}}, যা ধীরে ধীরে কমে ২০২৬ সালের অক্টোবরে ৭.০% হয়েছে {{c:2}}। খালি পেটে রক্তের গ্লুকোজও আগের চেয়ে কম, তবে এখনো স্বাভাবিক মাত্রার চেয়ে কিছুটা বেশি।',
          '| তারিখ | HbA1c | খালি পেটে গ্লুকোজ | মন্তব্য |\n|---|---|---|---|\n| ১০ ফেব্রুয়ারি ২০২৪ | ৮.৯% | ১৪০ mg/dL | বেশি {{c:1}} |\n| ২০ অক্টোবর ২০২৫ | ৭.৯% | ৭.৩ mmol/L | বেশি |\n| ২৮ অক্টোবর ২০২৬ | ৭.০% | ১২০ mg/dL | একটু বেশি {{c:2}} |',
          '- সর্বশেষ রিপোর্ট: পপুলার ডায়াগনস্টিক সেন্টার\n- পরের টেস্ট নিয়ে ডাক্তারের সাথে কথা বলুন',
          'এ বিষয়ে আপনার ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।',
        ].join('\n\n'),
        citations: [cite(1, r.ammuLab0 ?? '', '2024-02-10'), cite(2, r.ammuLab5 ?? '', '2026-10-28')],
        charts: [{ chartId: crypto.randomUUID(), memberId: fam.members.ammu.memberId, test: 'hba1c' }],
        createdAt: new Date(now - 30_000),
      },
    ])
  return { ...fam, threadId: thread.id }
}
