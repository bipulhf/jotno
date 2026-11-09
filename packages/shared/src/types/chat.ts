export type ChatCitationDto = {
  n: number
  recordId: string
  recordType: string
  recordDate: string | null
  title: string
  memberName: string
}
export type ChatChartDto = { chartId: string; memberId: string; test: string }

export type ChatMessageDto = {
  id: string
  role: 'user' | 'assistant'
  /** Assistant text keeps `{{c:n}}` placeholders where citation chips go. */
  content: string
  citations: ChatCitationDto[]
  charts: ChatChartDto[]
  createdAt: string
}

export type ChatThreadDto = { id: string; title: string | null; updatedAt: string }
export type ChatThreadDetailDto = ChatThreadDto & { messages: ChatMessageDto[] }

/** Server-sent events of `POST /chat/threads/:id/messages`. */
export type ChatStreamEvent =
  | { type: 'start'; userMessageId: string }
  | { type: 'delta'; text: string }
  | ({ type: 'citation' } & ChatCitationDto)
  | ({ type: 'chart' } & ChatChartDto)
  | { type: 'done'; messageId: string; title: string | null }
  | { type: 'error'; code: string }

export type LabSeriesDto = {
  test: { code: string | null; name: string; nameBn?: string | null; unit: string | null }
  refLow: number | null
  refHigh: number | null
  points: {
    date: string
    value: number | null
    valueText: string
    unit: string | null
    /** Unit as printed (when it equals `unit`, `valueText` is the value as reported). */
    unitRaw?: string | null
    flag: string
    recordId: string
  }[]
}
