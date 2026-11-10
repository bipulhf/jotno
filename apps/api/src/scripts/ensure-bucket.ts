import { ensureBucket } from '../storage/s3'

/** Create the file bucket if it doesn't exist yet (R2 buckets are usually made in the dashboard first). */
try {
  await ensureBucket()
  console.log('bucket ready')
} catch (e) {
  console.error(`bucket check failed: ${e instanceof Error ? e.message : 'error'}`)
  process.exit(1)
}
