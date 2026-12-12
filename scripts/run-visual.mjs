import { spawn } from 'node:child_process'

const args = process.argv.slice(2)
const isWin = process.platform === 'win32'
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm'

const child = spawn(
  pnpmCmd,
  ['exec', 'playwright', 'test', 'e2e/visual-regression.spec.ts', ...args],
  {
    stdio: 'inherit',
    shell: isWin,
    env: {
      ...process.env,
      VISUAL_SNAPSHOT: '1',
    },
  },
)

child.on('exit', (code) => {
  process.exit(code ?? 1)
})
