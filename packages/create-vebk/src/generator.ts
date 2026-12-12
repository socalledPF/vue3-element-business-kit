import { mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { toValidPackageName } from './args'
import { buildProjectFiles } from './templates'
import type { ScaffoldOptions, ScaffoldResult } from './types'

async function isNonEmptyDirectory(dirPath: string): Promise<boolean> {
  try {
    const info = await stat(dirPath)
    if (!info.isDirectory()) {
      throw new Error(`Target path "${dirPath}" already exists and is not a directory.`)
    }
    const entries = await readdir(dirPath)
    return entries.filter((name) => name !== '.git').length > 0
  } catch (err: any) {
    if (err && err.code === 'ENOENT') {
      return false
    }
    throw err
  }
}

export async function scaffoldProject(options: ScaffoldOptions): Promise<ScaffoldResult> {
  const targetDir = path.resolve(options.targetDir)
  const normalizedOptions: ScaffoldOptions = {
    ...options,
    targetDir,
    packageName: toValidPackageName(options.packageName || options.projectName),
  }

  if (!normalizedOptions.force && (await isNonEmptyDirectory(targetDir))) {
    throw new Error(
      `Target directory "${targetDir}" is not empty. Pass --force or choose an empty directory.`,
    )
  }

  const files = buildProjectFiles(normalizedOptions)
  await mkdir(targetDir, { recursive: true })

  const filesWritten: string[] = []
  for (const file of files) {
    const resolvedFilePath = path.resolve(targetDir, file.path)
    const relative = path.relative(targetDir, resolvedFilePath)
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error(`Refusing to write outside target directory: ${file.path}`)
    }
    await mkdir(path.dirname(resolvedFilePath), { recursive: true })
    await writeFile(resolvedFilePath, file.content, 'utf8')
    filesWritten.push(file.path)
  }

  return {
    targetDir,
    packageName: normalizedOptions.packageName,
    filesWritten,
    options: normalizedOptions,
  }
}
