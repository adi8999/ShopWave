#!/usr/bin/env node
/**
 * scripts/checkImages.js
 * Validates every category and product image URL in data/catalog.json & backend/app/data/catalog.json:
 *  1. Rejects random/placeholder hosts (picsum.photos, via.placeholder.com, placehold.co, dummyimage.com).
 *  2. Flags any duplicate primary image URL shared across more than one product.
 *  3. Verifies every primary and gallery image returns HTTP 200 with an image/* Content-Type.
 *  4. Confirms data/catalog.json and backend/app/data/catalog.json are identical.
 *
 * Usage:
 *   npm run check:images
 *   node scripts/checkImages.js
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const ROOT_CATALOG = path.join(ROOT, 'data', 'catalog.json')
const BACKEND_CATALOG = path.join(ROOT, 'backend', 'app', 'data', 'catalog.json')

const BANNED_HOSTS = [
  'picsum.photos',
  'via.placeholder.com',
  'placehold.co',
  'placehold.it',
  'dummyimage.com',
]

const CONCURRENCY = 6
const REQUEST_TIMEOUT_MS = 15000

async function checkUrl(url, attempt = 1) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'ShopWaveImageCheck/1.0 (https://github.com/adi8999/ShopWave)',
        Accept: 'image/*,*/*;q=0.8',
      },
    })
    const contentType = (res.headers.get('content-type') || '').toLowerCase()
    // Cancel body stream immediately once headers confirm status + content-type
    try {
      await res.body?.cancel()
    } catch {}
    if (res.status === 200 && contentType.startsWith('image/')) {
      return { ok: true, status: res.status, contentType }
    }
    if (attempt < 2) {
      return checkUrl(url, attempt + 1)
    }
    return { ok: false, status: res.status, contentType }
  } catch (err) {
    if (attempt < 2) {
      return checkUrl(url, attempt + 1)
    }
    return { ok: false, status: 0, error: err?.message || String(err) }
  } finally {
    clearTimeout(timer)
  }
}

async function runPool(items, worker, concurrency) {
  const results = new Array(items.length)
  let nextIdx = 0
  async function runner() {
    while (nextIdx < items.length) {
      const idx = nextIdx++
      results[idx] = await worker(items[idx], idx)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, runner))
  return results
}

async function main() {
  const rootRaw = fs.readFileSync(ROOT_CATALOG, 'utf-8')
  const backendRaw = fs.readFileSync(BACKEND_CATALOG, 'utf-8')
  const syncErrors = []
  if (rootRaw.trim() !== backendRaw.trim()) {
    syncErrors.push('data/catalog.json and backend/app/data/catalog.json are out of sync!')
  }

  const catalog = JSON.parse(rootRaw)
  const { categories = [], products = [] } = catalog

  const bannedFindings = []
  const duplicatePrimaries = []
  const primarySeen = new Map() // url -> first slug
  const uniqueUrls = new Map() // url -> array of owners

  const registerUrl = (url, owner) => {
    if (!url || typeof url !== 'string') {
      bannedFindings.push({ owner, url, reason: 'Missing or non-string URL' })
      return
    }
    try {
      const parsed = new URL(url)
      if (BANNED_HOSTS.some((h) => parsed.hostname.includes(h))) {
        bannedFindings.push({ owner, url, reason: `Banned placeholder host: ${parsed.hostname}` })
      }
    } catch {
      bannedFindings.push({ owner, url, reason: 'Invalid URL format' })
      return
    }
    if (!uniqueUrls.has(url)) uniqueUrls.set(url, [])
    uniqueUrls.get(url).push(owner)
  }

  for (const cat of categories) {
    registerUrl(cat.image_url, `category:${cat.slug}`)
  }

  for (const prod of products) {
    const owner = `product:${prod.slug}`
    if (primarySeen.has(prod.image_url)) {
      duplicatePrimaries.push({
        url: prod.image_url,
        products: [primarySeen.get(prod.image_url), prod.slug],
      })
    } else {
      primarySeen.set(prod.image_url, prod.slug)
    }
    registerUrl(prod.image_url, `${owner} (primary)`)
    const gallery = Array.isArray(prod.images) ? prod.images : []
    gallery.forEach((imgUrl, idx) => registerUrl(imgUrl, `${owner} (gallery[${idx}])`))
  }

  console.log(
    `Checking ${uniqueUrls.size} unique image URLs across ${categories.length} categories and ${products.length} products...`
  )

  const entries = Array.from(uniqueUrls.entries())
  const checked = await runPool(
    entries,
    async ([url, owners]) => {
      const res = await checkUrl(url)
      return { url, owners, ...res }
    },
    CONCURRENCY
  )

  const failedUrls = checked.filter((r) => !r.ok)

  if (syncErrors.length > 0) {
    console.error('\n❌ SYNC ERRORS:')
    syncErrors.forEach((e) => console.error(`  - ${e}`))
  }

  if (bannedFindings.length > 0) {
    console.error('\n❌ BANNED / INVALID IMAGE URLS:')
    bannedFindings.forEach((b) => console.error(`  - [${b.owner}] ${b.url} (${b.reason})`))
  }

  if (duplicatePrimaries.length > 0) {
    console.error('\n❌ DUPLICATE PRIMARY PRODUCT IMAGES:')
    duplicatePrimaries.forEach((d) =>
      console.error(`  - ${d.url} used by: ${d.products.join(', ')}`)
    )
  }

  if (failedUrls.length > 0) {
    console.error('\n❌ BROKEN / NON-200 IMAGE URLS:')
    failedUrls.forEach((f) =>
      console.error(
        `  - HTTP ${f.status} (${f.error || f.contentType || 'unknown'}) -> ${f.url} [${f.owners.join(', ')}]`
      )
    )
  }

  const totalErrors =
    syncErrors.length + bannedFindings.length + duplicatePrimaries.length + failedUrls.length

  console.log('\n────────── IMAGE VALIDATION SUMMARY ──────────')
  console.log(`Categories checked      : ${categories.length}`)
  console.log(`Products checked        : ${products.length}`)
  console.log(`Unique URLs verified    : ${checked.length - failedUrls.length}/${checked.length}`)
  console.log(`Banned/placeholder URLs : ${bannedFindings.length}`)
  console.log(`Duplicate primary URLs  : ${duplicatePrimaries.length}`)
  console.log(`Broken/non-200 URLs     : ${failedUrls.length}`)
  console.log(`Result                  : ${totalErrors === 0 ? '✅ PASS' : '❌ FAIL'}`)
  console.log('──────────────────────────────────────────────')

  process.exit(totalErrors === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error('Fatal error in checkImages.js:', err)
  process.exit(1)
})
