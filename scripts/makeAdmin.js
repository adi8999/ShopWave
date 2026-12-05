#!/usr/bin/env node
/**
 * scripts/makeAdmin.js
 * ────────────────────
 * Promotes (or revokes with --revoke) a ShopWave user by email in the active
 * SQLite or PostgreSQL database (`DATABASE_URL`).
 *
 * Usage:
 *   # Local database (backend/shopwave.db):
 *   node scripts/makeAdmin.js admin@yourdomain.com
 *
 *   # Production PostgreSQL database:
 *   DATABASE_URL="postgresql://user:pass@host:5432/shopwave?sslmode=require" \
 *     node scripts/makeAdmin.js your-email@example.com
 *
 *   # Demote back to customer:
 *   node scripts/makeAdmin.js your-email@example.com --revoke
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const BACKEND_DIR = path.join(ROOT_DIR, 'backend')
const PY_SCRIPT = path.join(BACKEND_DIR, 'scripts', 'make_admin.py')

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
if (rawArgs.length === 0 || rawArgs.includes('--help') || rawArgs.includes('-h')) {
  console.error(
    'Usage:\n' +
      '  node scripts/makeAdmin.js <email> [--revoke]\n' +
      '  DATABASE_URL="postgresql://..." node scripts/makeAdmin.js <email>'
  )
  process.exit(rawArgs.length === 0 ? 2 : 0)
}

const pythonBin = resolvePythonBin()
const result = spawnSync(pythonBin, [PY_SCRIPT, ...rawArgs], {
  cwd: BACKEND_DIR,
  env: {
    ...process.env,
    SECRET_KEY:
      process.env.SECRET_KEY || 'cli-make-admin-fallback-key-minimum-32-chars',
  },
  stdio: 'inherit',
})

if (result.error) {
  console.error(`❌ Failed to execute ${pythonBin}: ${result.error.message}`)
  process.exit(1)
}
process.exit(result.status ?? 1)
