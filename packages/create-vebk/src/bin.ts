import { runCli } from './cli'

runCli().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`\x1b[31mError: ${message}\x1b[0m`)
  process.exit(1)
})
