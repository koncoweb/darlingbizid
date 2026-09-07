import * as fs from 'fs'
import * as path from 'path'
import { GAS_WORKSPACE_DIR } from '../workspace/gas-workspace.ts'

export type GasProjectStatus = 'draft' | 'previewed' | 'bundled'

export interface GasProjectFile {
  path: string
  content: string
}

export interface GasProject {
  appName: string
  appType: string
  description: string
  files: GasProjectFile[]
  status: GasProjectStatus
}

let project: GasProject | null = null

export function getProject(): GasProject | null {
  return project
}

export function setProject(value: GasProject | null): void {
  project = value
}

export function ensureProject(appName = 'GasApp'): GasProject {
  if (!project) {
    project = {
      appName,
      appType: 'webapp',
      description: '',
      files: [],
      status: 'draft',
    }
  }
  return project
}

export function workspacePath(): string {
  return path.join(process.cwd(), GAS_WORKSPACE_DIR)
}

export function ensureWorkspaceDir(): string {
  const dir = workspacePath()
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function readWorkspaceFile(filename: string): string | null {
  const p = path.join(workspacePath(), filename)
  if (!fs.existsSync(p)) return null
  return fs.readFileSync(p, 'utf-8')
}

export function writeWorkspaceFile(filename: string, content: string): string {
  ensureWorkspaceDir()
  const p = path.join(workspacePath(), filename)
  fs.writeFileSync(p, content, 'utf-8')
  return p
}

export function listWorkspaceFiles(): string[] {
  if (!fs.existsSync(workspacePath())) return []
  return fs.readdirSync(workspacePath()).filter((f) => {
    return (
      f !== 'preview.html' &&
      (f.endsWith('.gs') || f.endsWith('.html') || f === 'appsscript.json')
    )
  })
}
