export { version } from './version'
export { createVebkMcpServer, getSupportedPackages } from './server'
export type { CreateServerOptions } from './server'
export {
  findComponent,
  getResolverHint,
  loadLlmsTxt,
  loadVebkCatalog,
  searchCatalog,
  suggestSimilarComponents,
} from './catalog'
export { generatePageScaffold } from './scaffold'
export type { GeneratedScaffold, GenerateScaffoldParams } from './scaffold'
export {
  generateScreenSchemaFromPrompt,
  validateScreenSchemaForMcp,
} from './screen-schema'
export type {
  GeneratedScreenSchemaResult,
  GenerateScreenSchemaParams,
  McpScreenIndustry,
  McpScreenSchema,
  McpScreenSchemaValidationResult,
} from './screen-schema'
export { auditVebkCode } from './auditor'
export type {
  AuditFinding,
  CatalogSearchHit,
  CodeAuditReport,
  ScaffoldPatternKey,
  SearchItemKind,
  VebkComponentEntry,
  VebkHookEntry,
  VebkPackageName,
  VebkSchemaCatalog,
  VebkUtilEntry,
} from './types'
