const { spawnSync } = require('node:child_process')
const crypto = require('node:crypto')
const path = require('node:path')
const { Client } = require('pg')
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true })

const root = path.resolve(__dirname, '..')

function safeTestDatabaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing from server/.env.')
  const source = new URL(process.env.DATABASE_URL)
  const host = source.hostname.toLowerCase()
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error('Integration tests only run against a loopback PostgreSQL host.')
  }
  const sourceDatabase = decodeURIComponent(source.pathname.replace(/^\//, ''))
  if (!['makesense_dev', 'makesense_test'].includes(sourceDatabase)) {
    throw new Error('Configured local database must be makesense_dev or makesense_test.')
  }
  const adminUrl = new URL(source)
  adminUrl.pathname = '/postgres'
  const testUrl = new URL(source)
  testUrl.pathname = '/makesense_test'
  return { adminUrl, testUrl }
}

async function ensureTestDatabase(adminUrl) {
  const client = new Client({ connectionString: adminUrl.toString() })
  try {
    await client.connect()
    const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', ['makesense_test'])
    if (!result.rowCount) await client.query('CREATE DATABASE "makesense_test"')
  } finally {
    await client.end().catch(() => {})
  }
}

function run(command, args, env) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit' })
  if (result.error) throw new Error('Could not start an integration-test command.')
  if (result.status !== 0) process.exitCode = result.status || 1
}

async function main() {
  let urls
  try {
    urls = safeTestDatabaseUrl()
    await ensureTestDatabase(urls.adminUrl)
  } catch {
    console.error('Integration test database check failed. Verify local PostgreSQL and makesense_test permissions.')
    process.exitCode = 1
    return
  }

  const env = {
    ...process.env,
    DATABASE_URL: urls.testUrl.toString(),
    JWT_ACCESS_SECRET: crypto.randomBytes(48).toString('base64url'),
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    MAKESENSE_AI_DRAFT: '0',
  }
  run(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'], env)
  if (process.exitCode) return
  run(process.execPath, ['--test', 'tests/auth.integration.js'], env)
}

main().catch(() => {
  console.error('Integration tests could not be started safely.')
  process.exitCode = 1
})
