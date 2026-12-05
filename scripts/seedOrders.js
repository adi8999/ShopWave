#!/usr/bin/env node
/**
 * scripts/seedOrders.js
 * ─────────────────────
 * Generates 300 realistic demo orders over the last 120 days (marked `isDemo: true` /
 * `is_demo = true` in the database), or removes all demo orders with `--delete`.
 *
 * Usage:
 *   # Local database (backend/shopwave.db):
 *   node scripts/seedOrders.js
 *
 *   # Production PostgreSQL database:
 *   DATABASE_URL="postgresql://user:pass@host:5432/shopwave?sslmode=require" \
 *     node scripts/seedOrders.js
 *
 *   # Delete all demo orders later:
 *   DATABASE_URL="postgresql://user:pass@host:5432/shopwave?sslmode=require" \
 *     node scripts/seedOrders.js --delete
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const BACKEND_DIR = path.join(ROOT_DIR, 'backend')
const PY_SCRIPT = path.join(BACKEND_DIR, 'scripts', 'seed_orders.py')

function resolvePythonBin() {
  const candidates = [
    process.env.PYTHON_BIN,
    '/Library/Frameworks/Python.framework/Versions/3.11/bin/python3.11',
    path.join(BACKEND_DIR, 'venv', 'bin', 'python3'),
    'python3',
    'python',
  ].filter(Boolean)

  for (const bin of candidates) {
    if (bin.startsWith('/') && !existsSync(bin)) continue
    const probe = spawnSync(bin, ['-c', 'import sqlalchemy'], { stdio: 'ignore' })
    if (probe.status === 0) return bin
  }
  return 'python3'
}

const rawArgs = process.argv.slice(2)
if (rawArgs.includes('--help') || rawArgs.includes('-h')) {
  console.log(
    'Usage:\n' +
      '  node scripts/seedOrders.js [--count 300] [--replace]\n' +
      '  node scripts/seedOrders.js --delete\n' +
      '  DATABASE_URL="postgresql://..." node scripts/seedOrders.js'
  )
  process.exit(0)
}

const pythonBin = resolvePythonBin()
const result = spawnSync(pythonBin, [PY_SCRIPT, ...rawArgs], {
  cwd: BACKEND_DIR,
  env: {
    ...process.env,
    PYTHONPATH: BACKEND_DIR,
  },
  stdio: 'inherit',
})

if (result.error) {
  console.error('Failed to execute seed_orders.py:', result.error.message)
  process.exit(1)
}
process.exit(result.status ?? 0)
