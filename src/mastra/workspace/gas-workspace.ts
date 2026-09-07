import { Workspace, LocalFilesystem, LocalSandbox } from '@mastra/core/workspace'

export const GAS_WORKSPACE_DIR = './gas-workspace'

export const gasWorkspace = new Workspace({
  filesystem: new LocalFilesystem({ basePath: GAS_WORKSPACE_DIR }),
  sandbox: new LocalSandbox({ workingDirectory: GAS_WORKSPACE_DIR }),
})
