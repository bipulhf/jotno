export type BugStatus = 'open' | 'fixed'

/** A bug report as the admin inbox shows it. */
export type AdminBugReportDto = {
  id: string
  message: string
  status: BugStatus
  createdAt: string
  fixedAt: string | null
  user: { id: string; name: string } | null
  family: { id: string; name: string } | null
  context: {
    path: string
    viewport: string
    locale: string
    theme: string
    online: boolean
    standalone: boolean
    error: string | null
    userAgent: string
  }
}
