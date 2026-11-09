import { members } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { AddMemberInput, RoleInput, UpdateMemberInput, UpgradeMemberInput } from '@jotno/shared/schemas/family'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { clientIp } from '../auth/session'
import { isFamilyAdmin } from '../authz/actor'
import { actorOf, requireAuth, requireFamilyAdmin, requireOwner } from '../authz/guards'
import { db } from '../db'
import { AppError, notFound } from '../http/errors'
import { uuidParams } from '../http/params'
import type { AppEnv } from '../http/types'
import { v } from '../http/validate'
import { resetPasswordToPhone } from '../services/accounts'
import {
  addMember,
  assertCanResetPassword,
  getMember,
  memberInFamily,
  setRole,
  updateMember,
  upgradeMember,
} from '../services/family'
import { sniffMime } from '../storage/magic'
import { deleteObjects, presignGet, putObject } from '../storage/s3'

const MAX_PHOTO_BYTES = 512 * 1024

export const memberRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .post('/', requireFamilyAdmin, v('json', AddMemberInput), async (c) =>
    c.json(await addMember(actorOf(c), c.req.valid('json')), 201),
  )
  .get('/:id', uuidParams, async (c) => c.json(await getMember(actorOf(c), c.req.param('id'))))
  .patch('/:id', uuidParams, v('json', UpdateMemberInput), async (c) =>
    c.json(await updateMember(actorOf(c), c.req.param('id'), c.req.valid('json'))),
  )
  .post('/:id/upgrade', uuidParams, requireFamilyAdmin, v('json', UpgradeMemberInput), async (c) =>
    c.json(await upgradeMember(actorOf(c), c.req.param('id'), c.req.valid('json').phone)),
  )
  .post('/:id/role', uuidParams, requireOwner, v('json', RoleInput), async (c) => {
    await setRole(actorOf(c), c.req.param('id'), c.req.valid('json').role)
    return c.json({ ok: true })
  })
  .post('/:id/reset-password', uuidParams, requireFamilyAdmin, async (c) => {
    const userId = await assertCanResetPassword(actorOf(c), c.req.param('id'))
    await resetPasswordToPhone(userId, 'family_admin', { ip: clientIp(c), userAgent: c.req.header('user-agent') ?? '' })
    return c.json({ ok: true })
  })
  .put('/:id/photo', uuidParams, async (c) => {
    const actor = actorOf(c)
    const id = c.req.param('id')
    const row = await memberInFamily(actor, id)
    if (!isFamilyAdmin(actor) && actor.memberId !== id) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
    const bytes = new Uint8Array(await c.req.arrayBuffer())
    if (bytes.length > MAX_PHOTO_BYTES) throw new AppError(413, 'FILE_TOO_LARGE', 'Photo too large')
    const mime = sniffMime(bytes)
    if (!mime || mime === 'application/pdf') throw new AppError(400, 'FILE_TYPE', 'Unsupported image')
    const key = `m/${id}/${crypto.randomUUID()}/avatar.${mime.split('/')[1]}`
    await putObject(key, bytes, mime)
    await db().update(members).set({ photoKey: key, updatedAt: clock.now() }).where(eq(members.id, id))
    if (row.m.photoKey) await deleteObjects([row.m.photoKey]).catch(() => {})
    return c.json(await getMember(actor, id))
  })
  .delete('/:id/photo', uuidParams, async (c) => {
    const actor = actorOf(c)
    const id = c.req.param('id')
    const row = await memberInFamily(actor, id)
    if (!isFamilyAdmin(actor) && actor.memberId !== id) throw new AppError(403, 'FORBIDDEN', 'Cannot edit this member')
    await db().update(members).set({ photoKey: null, updatedAt: clock.now() }).where(eq(members.id, id))
    if (row.m.photoKey) await deleteObjects([row.m.photoKey]).catch(() => {})
    return c.json({ ok: true })
  })
  .get('/:id/photo', uuidParams, async (c) => {
    const row = await memberInFamily(actorOf(c), c.req.param('id'))
    if (!row.m.photoKey) throw notFound()
    c.header('Cache-Control', 'private, max-age=240')
    return c.redirect(await presignGet(row.m.photoKey, { expiresIn: 300 }), 302)
  })
