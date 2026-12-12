/* global window, Element */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(currentDir, '../..')
const serverEntry = path.join(currentDir, '.output/server/index.mjs')
const port = Number(process.env.NUXT_SMOKE_PORT || 4195)
const baseUrl = `http://127.0.0.1:${port}/`

const serverProc = spawn(process.execPath, [serverEntry], {
  cwd: currentDir,
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(port),
    NITRO_HOST: '127.0.0.1',
    NITRO_PORT: String(port),
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let serverStderr = ''
let serverStdout = ''
let serverExitCode = null
serverProc.stdout.on('data', (chunk) => {
  serverStdout += chunk.toString()
})
serverProc.stderr.on('data', (chunk) => {
  serverStderr += chunk.toString()
})
serverProc.on('exit', (code) => {
  serverExitCode = code
})

async function waitForServerOrExit(url, timeoutMs = 20_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (serverExitCode !== null) {
      throw new Error(
        `Nuxt Nitro server exited early (code ${serverExitCode}).\nSTDOUT: ${serverStdout}\nSTDERR: ${serverStderr}`,
      )
    }
    try {
      const res = await fetch(url)
      if (res.ok) return res
      const body = await res.text()
      throw new Error(`Nuxt SSR returned HTTP ${res.status}:\n${body.slice(0, 1200)}`)
    } catch (err) {
      if (err && String(err.message).startsWith('Nuxt SSR returned HTTP')) throw err
      // retry while binding
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(
    `Timed out waiting for Nuxt Nitro SSR server at ${url}\nSTDOUT: ${serverStdout}\nSTDERR: ${serverStderr}`,
  )
}

try {
  // 1. Verify raw SSR HTTP response contains real server-rendered markup
  const res = await waitForServerOrExit(baseUrl)
  const html = await res.text()

  const requiredSnippets = [
    'Nuxt 3 SSR 零水合冒烟页',
    'Nuxt 3 Universal SSR',
    '壹万玖仟贰佰元叁角',
    'SSR 订单总额',
    'vebk-pro-table',
    'Nuxt SSR 大屏顶栏',
  ]
  for (const snippet of requiredSnippets) {
    if (!html.includes(snippet)) {
      throw new Error(`SSR HTML missing expected markup: "${snippet}"`)
    }
  }
  console.log('[nuxt-ssr-smoke] Raw Nitro SSR HTML verified (HTTP 200 + all 6 markers present)')

  // 2. Verify real browser hydration with ZERO Vue hydration warnings (when Playwright is available)
  if (process.env.SKIP_BROWSER !== '1') {
    const requireFromRoot = createRequire(path.join(rootDir, 'package.json'))
    const { chromium } = requireFromRoot('@playwright/test')
    const launchOpts = process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}
    const browser = await chromium.launch(launchOpts)
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })

    const pageErrors = []
    const hydrationWarnings = []
    const consoleWarnings = []
    const consoleErrors = []

    page.on('pageerror', (err) => pageErrors.push(err.message))
    const hydrationPromises = []
    page.on('console', (msg) => {
      const text = msg.text()
      if (/hydrat/i.test(text) && (msg.type() === 'warning' || msg.type() === 'error')) {
        const p = Promise.all(
          msg.args().map((arg) =>
            arg
              .evaluate((v) =>
                v instanceof Element
                  ? `<${v.tagName.toLowerCase()} class="${v.className}">${v.innerHTML.slice(0, 120)}</${v.tagName.toLowerCase()}>`
                  : String(v),
              )
              .catch(() => ''),
          ),
        ).then((parts) => {
          hydrationWarnings.push(parts.filter(Boolean).join(' ') || text)
        })
        hydrationPromises.push(p)
      } else if (msg.type() === 'warning') {
        consoleWarnings.push(text)
      } else if (msg.type() === 'error' && !text.includes('favicon.ico')) {
        consoleErrors.push(text)
      }
    })

    // Seed localStorage BEFORE page load to stress-test persisted theme/table/filter hydration!
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'vebk:filter-views:nuxt-ssr-views',
        JSON.stringify([{ id: 'custom-ssr', name: '持久化视图', params: { status: 'pending' } }]),
      )
      window.localStorage.setItem(
        'vebk:theme:nuxt-ssr-smoke-theme',
        JSON.stringify({
          preset: 'emerald',
          primaryColor: '#0f9d58',
          density: 'default',
          dark: false,
          radius: 6,
        }),
      )
    })

    try {
      await page.goto(baseUrl, { waitUntil: 'networkidle' })
      await page.waitForSelector('.vebk-pro-table', { timeout: 15_000 })
      // Wait for client hydration + onMounted persisted views/theme to settle
      await page.waitForTimeout(400)

      const bodyText = await page.locator('body').innerText()
      if (!bodyText.includes('持久化视图')) {
        throw new Error('Expected persisted ProFilterViews chip to hydrate cleanly after onMounted')
      }
      if (!bodyText.includes('星辰云科技')) {
        throw new Error('Expected ProTable client rows to render after hydration')
      }

      await Promise.all(hydrationPromises)
      if (hydrationWarnings.length > 0) {
        const extra = consoleWarnings.length ? `\nAll warnings:\n- ${consoleWarnings.join('\n- ')}` : ''
        throw new Error(`Vue Hydration warnings detected:\n- ${hydrationWarnings.join('\n- ')}${extra}`)
      }
      if (pageErrors.length > 0 || consoleErrors.length > 0) {
        throw new Error(
          `Runtime errors detected: pageErrors=${JSON.stringify(pageErrors)}, consoleErrors=${JSON.stringify(consoleErrors)}`,
        )
      }
      console.log(
        '[nuxt-ssr-smoke] Real browser hydration PASSED (0 hydration warnings, 0 page errors, persisted localStorage hydrated cleanly)',
      )
    } finally {
      await browser.close()
    }
  }
} finally {
  serverProc.kill('SIGTERM')
  if (serverStderr.trim()) {
    console.error('[nuxt-ssr-smoke] server stderr:', serverStderr.trim())
  }
}
