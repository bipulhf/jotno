import type { Actor } from '../authz/actor'

export type AppEnv = {
  Variables: {
    requestId: string
    sessionId?: string
    sessionUserId?: string
    actor?: Actor
  }
}
