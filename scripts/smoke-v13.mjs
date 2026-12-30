import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const requireFromMcp = createRequire(path.join(rootDir, 'packages/mcp/package.json'))

async function smokeCreateVebk() {
  const cliPath = path.join(rootDir, 'packages/create-vebk/dist/cli.mjs')
  const tempRoot = await mkdtemp(path.join(tmpdir(), 'vebk-smoke-cli-'))

  try {
    const { stdout: helpOut } = await execFileAsync(process.execPath, [cliPath, '--help'])
    if (!helpOut.includes('@vebk/create')) {
      throw new Error('@vebk/create --help missing expected banner')
    }

    const fullDir = path.join(tempRoot, 'full-app')
    await execFileAsync(process.execPath, [cliPath, fullDir, '--yes'])
    const fullPkg = JSON.parse(await readFile(path.join(fullDir, 'package.json'), 'utf8'))
    if (!fullPkg.dependencies['@vebk/ui'] || !fullPkg.dependencies['@vebk/screen']) {
      throw new Error('create-vebk full scaffold missing expected @vebk dependencies')
    }
    const fullVite = await readFile(path.join(fullDir, 'vite.config.ts'), 'utf8')
    if (fullVite.includes('process.env')) {
      throw new Error('Generated vite.config.ts must not reference process.env')
    }

    const minDir = path.join(tempRoot, 'minimal-app')
    await execFileAsync(process.execPath, [cliPath, minDir, '--minimal', '--yes'])
    const minPkg = JSON.parse(await readFile(path.join(minDir, 'package.json'), 'utf8'))
    if (minPkg.dependencies['@vebk/charts'] || minPkg.dependencies['@vebk/screen']) {
      throw new Error('create-vebk --minimal should not include charts/screen dependencies')
    }

    console.log('[smoke:v1.3] @vebk/create binary smoke PASSED (help + full + minimal)')
  } finally {
    await rm(tempRoot, { recursive: true, force: true })
  }
}

async function smokeMcpStdio() {
  const { Client } = await import(
    pathToFileURL(requireFromMcp.resolve('@modelcontextprotocol/sdk/client/index.js')).href
  )
  const { StdioClientTransport } = await import(
    pathToFileURL(requireFromMcp.resolve('@modelcontextprotocol/sdk/client/stdio.js')).href
  )
  const mcpBinPath = path.join(rootDir, 'packages/mcp/dist/cli.mjs')
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [mcpBinPath],
    stderr: 'pipe',
  })

  const client = new Client({ name: 'vebk-ci-smoke', version: '1.0.0' })
  await client.connect(transport)

  try {
    const tools = await client.listTools()
    if (tools.tools.length < 8) {
      throw new Error(`Expected >= 8 MCP tools, received ${tools.tools.length}`)
    }

    const genRes = await client.callTool({
      name: 'vebk_generate_screen_schema',
      arguments: { prompt: '智慧能源光伏调度大屏', response_format: 'json' },
    })
    const genJson = JSON.parse(genRes.content[0].text)
    if (!genJson.validationSummary?.valid) {
      throw new Error('MCP vebk_generate_screen_schema failed validation')
    }

    const compRes = await client.callTool({
      name: 'vebk_get_component',
      arguments: { name: 'ProTable', response_format: 'json' },
    })
    const compJson = JSON.parse(compRes.content[0].text)
    if (!compJson.found || compJson.component.name !== 'ProTable') {
      throw new Error('MCP vebk_get_component failed for ProTable')
    }

    const llms = await client.readResource({ uri: 'vebk://llms.txt' })
    if (!llms.contents[0].text.includes('ProTable')) {
      throw new Error('MCP vebk://llms.txt resource missing ProTable')
    }

    console.log(
      `[smoke:v1.3] @vebk/mcp stdio JSON-RPC smoke PASSED (${tools.tools.length} tools verified)`,
    )
  } finally {
    await client.close()
  }
}

await smokeCreateVebk()
await smokeMcpStdio()
