import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createVebkMcpServer } from './server'
import { version } from './version'

function parseBinArgs(argv: string[]) {
  let help = false
  let showVersion = false
  let schemaPath: string | undefined

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '-h' || arg === '--help') {
      help = true
    } else if (arg === '-v' || arg === '--version') {
      showVersion = true
    } else if (arg === '--schema' || arg?.startsWith('--schema=')) {
      schemaPath = arg.includes('=') ? arg.slice('--schema='.length) : argv[++i]
    }
  }

  return { help, showVersion, schemaPath }
}

async function main() {
  const { help, showVersion, schemaPath } = parseBinArgs(process.argv.slice(2))

  if (help) {
    console.error(
      [
        `@vebk/mcp v${version} — Model Context Protocol server for @vebk/ui, @vebk/charts & @vebk/screen`,
        '',
        'Usage:',
        '  npx -y @vebk/mcp [--schema /path/to/component-schema.json]',
        '',
        'Options:',
        '  --schema <path>   Override bundled component-schema.json (or set VEBK_SCHEMA_PATH)',
        '  -v, --version     Print server version',
        '  -h, --help        Print help message',
      ].join('\n'),
    )
    return
  }

  if (showVersion) {
    console.log(version)
    return
  }

  const server = createVebkMcpServer({ schemaPath })
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error(`[vebk-mcp-server] v${version} running on stdio`)
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.stack || error.message : String(error)
  console.error(`[vebk-mcp-server] Fatal error: ${message}`)
  process.exit(1)
})
