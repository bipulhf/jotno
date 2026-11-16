export type ChatCitationDto = {
  n: number
  recordId: string
  recordType: string
  recordDate: string | null
  title: string
  memberName: string
}
/** A record the user attached to a question. */
export type ChatRefDto = Omit<ChatCitationDto, 'n'>
export type ChatChartDto = { chartId: string; memberId: string; test: string }

/** One thing the assistant did while answering: a tool it used, shown as a step above the answer. */
export type ChatStepDto = {
  id: string
  /** Tool name, e.g. `search_records`; the app turns it into a sentence. */
  tool: string
  status: 'running' | 'done' | 'error'
  /** Short, safe detail for the step label (a search phrase, a member name, a test). */
  detail: string | null
}

export type ChatActionKind = 'reminder' | 'share_link' | 'emergency_update' | 'pharmacy_entry'
export type ChatActionStatus = 'pending' | 'confirmed' | 'cancelled' | 'failed'

/** Something the assistant prepared; it only happens when the user confirms it. */
export type ChatActionDto = {
  id: string
  kind: ChatActionKind
  status: ChatActionStatus
  memberId: string
  memberName: string
  /** What will happen, as the user reviews it (fields depend on `kind`). */
  preview: ChatActionPreview
  /** After confirming: e.g. the doctor link's address. */
  result: { url?: string; recordId?: string; reminderId?: string } | null
}

export type ChatActionPreview =
  | {
      kind: 'reminder'
      title: string
      body: string | null
      schedule:
        | { type: 'once'; at: string[] }
        | { type: 'repeat'; every: 'day' | 'week' | 'month'; time: string; start: string; end: string | null }
    }
  | {
      kind: 'share_link'
      records: { id: string; title: string; date: string | null }[]
      expiresIn: string
      includeSummary: boolean
    }
  | {
      kind: 'emergency_update'
      note?: string | null
      contacts?: { name: string; relation: string; phone: string }[]
      medicines?: string[] | null
    }
  | { kind: 'pharmacy_entry'; date: string; medicines: string[] }

export type ChatMessageDto = {
  id: string
  role: 'user' | 'assistant'
  /** Assistant text keeps `{{c:n}}` placeholders where citation chips go. */
  content: string
  citations: ChatCitationDto[]
  charts: ChatChartDto[]
  steps: ChatStepDto[]
  actions: ChatActionDto[]
  /** Records the user attached (user messages). */
  refs: ChatRefDto[]
  /** The user's thumbs up or down on an answer (assistant messages). */
  rating: 'up' | 'down' | null
  createdAt: string
}

export type ChatThreadDto = { id: string; title: string | null; updatedAt: string }
export type ChatThreadDetailDto = ChatThreadDto & {
  messages: ChatMessageDto[]
  /** An answer is being written right now (it goes on when the connection drops); the app waits for it. */
  answering: boolean
}

/** Server-sent events of `POST /chat/threads/:id/messages`. */
export type ChatStreamEvent =
  | { type: 'start'; userMessageId: string }
  | { type: 'delta'; text: string }
  | ({ type: 'citation' } & ChatCitationDto)
  | ({ type: 'chart' } & ChatChartDto)
  | ({ type: 'step' } & ChatStepDto)
  | { type: 'action'; action: ChatActionDto }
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
