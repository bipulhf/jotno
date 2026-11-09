// Preloaded by `bun run test:api`: point everything at the docker test stack.
process.env.NODE_ENV = 'test'
process.env.TEST_ROUTES = '1'
process.env.APP_URL ??= 'http://localhost:3100'
process.env.DATABASE_URL ??= `postgres://jotno:jotno@localhost:${process.env.JOTNO_TEST_PG_PORT ?? '55433'}/jotno_test`
process.env.S3_ENDPOINT ??= `http://localhost:${process.env.JOTNO_TEST_S3_PORT ?? '59100'}`
process.env.SMTP_URL ??= `smtp://localhost:${process.env.JOTNO_TEST_SMTP_PORT ?? '51125'}`
process.env.MAILPIT_API_URL ??= `http://localhost:${process.env.JOTNO_TEST_MAIL_UI_PORT ?? '58125'}`
process.env.AI_PROVIDER = 'fake'
process.env.PUSH_MODE = 'sink'
process.env.LOG_LEVEL ??= 'silent'
process.env.FIXTURES_DIR ??= new URL('../../../e2e/fixtures', import.meta.url).pathname

const { runMigrations } = await import('@jotno/db/migrate')
await runMigrations(process.env.DATABASE_URL)
