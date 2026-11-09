import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { env } from '../config'

let internal: S3Client | null = null
let publicClient: S3Client | null = null

function makeClient(endpoint: string): S3Client {
  const e = env()
  return new S3Client({
    endpoint,
    region: e.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
}

/** Client used by the server itself. */
export function s3(): S3Client {
  if (!internal) internal = makeClient(env().S3_ENDPOINT)
  return internal
}

/** Client used only to sign URLs the browser will call (may use a public endpoint). */
function signer(): S3Client {
  if (!publicClient) publicClient = env().S3_PUBLIC_ENDPOINT ? makeClient(env().S3_PUBLIC_ENDPOINT) : s3()
  return publicClient
}

const bucket = () => env().S3_BUCKET

export async function presignPut(
  key: string,
  contentType: string,
  contentLength: number,
  expiresIn = 300,
): Promise<string> {
  const cmd = new PutObjectCommand({
    Bucket: bucket(),
    Key: key,
    ContentType: contentType,
    ContentLength: contentLength,
  })
  return getSignedUrl(signer(), cmd, { expiresIn, signableHeaders: new Set(['content-type', 'content-length']) })
}

export async function presignGet(
  key: string,
  opts: { filename?: string; attachment?: boolean; contentType?: string; expiresIn?: number } = {},
): Promise<string> {
  const disposition = `${opts.attachment ? 'attachment' : 'inline'}${opts.filename ? `; filename*=UTF-8''${encodeURIComponent(opts.filename)}` : ''}`
  const cmd = new GetObjectCommand({
    Bucket: bucket(),
    Key: key,
    ResponseContentDisposition: disposition,
    ...(opts.contentType ? { ResponseContentType: opts.contentType } : {}),
  })
  return getSignedUrl(signer(), cmd, { expiresIn: opts.expiresIn ?? 300 })
}

export async function headObject(key: string): Promise<{ size: number; contentType: string | undefined } | null> {
  try {
    const r = await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }))
    return { size: r.ContentLength ?? 0, contentType: r.ContentType }
  } catch (e) {
    const status = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
    if (status === 404 || (e as Error).name === 'NotFound') return null
    throw e
  }
}

export async function getObjectBytes(key: string): Promise<Uint8Array> {
  const r = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }))
  if (!r.Body) throw new Error('empty object body')
  return r.Body.transformToByteArray()
}

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }))
}

export async function deleteObjects(keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += 900) {
    const chunk = keys.slice(i, i + 900)
    if (chunk.length === 0) continue
    await s3().send(
      new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }),
    )
  }
}

export async function ensureBucket(): Promise<void> {
  try {
    await s3().send(new HeadBucketCommand({ Bucket: bucket() }))
  } catch {
    await s3().send(new CreateBucketCommand({ Bucket: bucket() }))
  }
}

export async function storageHealthy(): Promise<boolean> {
  try {
    await s3().send(new HeadBucketCommand({ Bucket: bucket() }))
    return true
  } catch {
    return false
  }
}
