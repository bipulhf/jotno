import {
  ChangePasswordInput,
  ForgotInput,
  LoginInput,
  ResetInput,
  SignupInput,
  VerifyEmailInput,
} from '@jotno/shared/schemas/auth'
import { Hono } from 'hono'
import { clearSessionCookie, clientIp, type HasHeaders, revokeSession, setSessionCookie } from '../auth/session'
import { actorOf, requireAuth } from '../authz/guards'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import {
  changePassword,
  checkResetToken,
  login,
  requestPasswordReset,
  resetPasswordWithToken,
  signup,
  verifyEmail,
} from '../services/accounts'
import { securityEvent } from '../services/security-events'

const reqCtx = (c: HasHeaders) => ({ ip: clientIp(c), userAgent: c.req.header('user-agent') ?? '' })

export const authRoutes = new Hono<AppEnv>()
  .post('/signup', v('json', SignupInput), async (c) => {
    const { token } = await signup(c.req.valid('json'), reqCtx(c))
    setSessionCookie(c, token, true)
    return c.json({ ok: true }, 201)
  })
  .post('/login', v('json', LoginInput), async (c) => {
    const input = c.req.valid('json')
    const r = await login(input, reqCtx(c))
    setSessionCookie(c, r.token, input.remember)
    return c.json({ ok: true, mustChangePassword: r.mustChangePassword })
  })
  .post('/logout', requireAuth, async (c) => {
    const sid = c.get('sessionId')
    if (sid) await revokeSession(sid, actorOf(c).userId)
    await securityEvent(actorOf(c).userId, 'logout', reqCtx(c))
    clearSessionCookie(c)
    return c.json({ ok: true })
  })
  .post('/change-password', requireAuth, v('json', ChangePasswordInput), async (c) => {
    await changePassword(actorOf(c).userId, c.get('sessionId'), c.req.valid('json'), reqCtx(c))
    return c.json({ ok: true })
  })
  .post('/forgot', v('json', ForgotInput), async (c) => {
    await requestPasswordReset(c.req.valid('json').phone)
    return c.json({ ok: true })
  })
  .get('/reset/:token', async (c) => {
    await checkResetToken(c.req.param('token'))
    return c.json({ ok: true })
  })
  .post('/reset', v('json', ResetInput), async (c) => {
    const { token, password } = c.req.valid('json')
    await resetPasswordWithToken(token, password, reqCtx(c))
    return c.json({ ok: true })
  })
  .post('/verify-email', v('json', VerifyEmailInput), async (c) => {
    await verifyEmail(c.req.valid('json').token)
    return c.json({ ok: true })
  })
