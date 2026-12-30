import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { auditVebkCode } from './auditor'
import {
  findComponent,
  getResolverHint,
  loadLlmsTxt,
  loadVebkCatalog,
  searchCatalog,
  suggestSimilarComponents,
} from './catalog'
import { generatePageScaffold } from './scaffold'
import {
  generateScreenSchemaFromPrompt,
  validateScreenSchemaForMcp,
} from './screen-schema'
import type { ScaffoldPatternKey, VebkPackageName, VebkSchemaCatalog } from './types'
import { version } from './version'

const RESPONSE_FORMAT_SCHEMA = z
  .enum(['markdown', 'json'])
  .default('markdown')
  .describe("Output format: 'markdown' for readable docs or 'json' for structured machine processing")

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const

export interface CreateServerOptions {
  schemaPath?: string
  llmsPath?: string
  catalog?: VebkSchemaCatalog
  llmsTxt?: string
}

export function createVebkMcpServer(options: CreateServerOptions = {}): McpServer {
  const catalog = options.catalog ?? loadVebkCatalog(options.schemaPath)
  const llmsTxt = options.llmsTxt ?? loadLlmsTxt(options.llmsPath)

  const server = new McpServer({
    name: 'vebk-mcp-server',
    version,
  })

  // 1. vebk_list_components
  server.registerTool(
    'vebk_list_components',
    {
      title: 'List @vebk Components',
      description:
        'List enterprise Vue 3 components across @vebk/ui, @vebk/charts, @vebk/screen, @vebk/screen-geo, @vebk/screen-video, and @vebk/screen-designer with optional package/category filters and pagination.',
      inputSchema: {
        package: z
          .enum([
            '@vebk/ui',
            '@vebk/charts',
            '@vebk/screen',
            '@vebk/screen-geo',
            '@vebk/screen-video',
            '@vebk/screen-3d',
            '@vebk/screen-designer',
          ])
          .optional()
          .describe(
            "Filter by package name: '@vebk/ui', '@vebk/charts', '@vebk/screen', '@vebk/screen-geo', '@vebk/screen-video', '@vebk/screen-3d', or '@vebk/screen-designer'",
          ),
        category: z
          .string()
          .max(60)
          .optional()
          .describe("Optional case-insensitive category filter, e.g. 'CRUD Data', 'Data Entry', 'BigScreen'"),
        limit: z.number().int().min(1).max(100).default(30).describe('Maximum results per page (1-100)'),
        offset: z.number().int().min(0).default(0).describe('Number of items to skip for pagination'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      let filtered = catalog.components
      if (params.package) {
        filtered = filtered.filter((item) => item.package === params.package)
      }
      if (params.category) {
        const needle = params.category.trim().toLowerCase()
        filtered = filtered.filter((item) => item.category.toLowerCase().includes(needle))
      }

      const total = filtered.length
      const pageItems = filtered.slice(params.offset, params.offset + params.limit)
      const hasMore = params.offset + pageItems.length < total

      const structured = {
        catalogVersion: catalog.version,
        total,
        count: pageItems.length,
        offset: params.offset,
        has_more: hasMore,
        ...(hasMore ? { next_offset: params.offset + pageItems.length } : {}),
        components: pageItems.map((item) => ({
          name: item.name,
          package: item.package,
          category: item.category,
          summary: item.summary,
          keyPropsCount: item.keyProps.length,
        })),
      }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const lines = [
        `# @vebk Component Catalog (v${catalog.version})`,
        '',
        `Showing ${pageItems.length} of ${total} component(s) (offset ${params.offset})`,
        '',
      ]
      for (const comp of pageItems) {
        lines.push(`- **${comp.name}** (\`${comp.package}\` | ${comp.category}): ${comp.summary}`)
      }
      if (hasMore) {
        lines.push('', `More results available. Call again with \`offset: ${params.offset + pageItems.length}\`.`)
      }

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: structured,
      }
    },
  )

  // 2. vebk_get_component
  server.registerTool(
    'vebk_get_component',
    {
      title: 'Get @vebk Component Contract',
      description:
        'Retrieve detailed API contract (package, category, summary, keyProps, keySlots, keyExpose, resolver setup, and guardrails) for a specific @vebk component.',
      inputSchema: {
        name: z
          .string()
          .min(1)
          .max(80)
          .describe("Component name or alias, e.g. 'ProTable', 'pro-form', 'SchemaForm', 'ScreenRenderer'"),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const comp = findComponent(catalog, params.name)
      if (!comp) {
        const suggestions = suggestSimilarComponents(catalog, params.name, 5)
        const errorPayload = {
          found: false,
          query: params.name,
          suggestions,
        }
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Component "${params.name}" not found in @vebk catalog. Did you mean: ${suggestions.join(', ')}? Use vebk_list_components or vebk_search_catalog to browse all components.`,
            },
          ],
          structuredContent: errorPayload,
        }
      }

      const resolverHint = getResolverHint(comp.package)
      const relatedAntiPatterns = catalog.antiPatterns.filter(
        (rule) =>
          rule.toLowerCase().includes(comp.name.toLowerCase()) ||
          rule.toLowerCase().includes(comp.package.toLowerCase()),
      )

      const structured = {
        found: true,
        component: comp,
        importExample: `import { ${comp.name} } from '${comp.package}'`,
        resolverHint,
        relatedAntiPatterns,
      }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const lines = [
        `# ${comp.name} (\`${comp.package}\` | ${comp.category})`,
        '',
        comp.summary,
        '',
        '## Import & On-Demand Resolver',
        '```ts',
        structured.importExample,
        resolverHint,
        '```',
        '',
        `## Key Props (${comp.keyProps.length})`,
        comp.keyProps.map((p) => `- \`${p}\``).join('\n'),
      ]

      if (comp.keySlots?.length) {
        lines.push('', `## Key Slots (${comp.keySlots.length})`, comp.keySlots.map((s) => `- \`#${s}\``).join('\n'))
      }
      if (comp.keyExpose?.length) {
        lines.push('', `## Exposed Methods (${comp.keyExpose.length})`, comp.keyExpose.map((m) => `- \`${m}()\``).join('\n'))
      }
      if (relatedAntiPatterns.length) {
        lines.push('', '## Related Guardrails', relatedAntiPatterns.map((r) => `- ${r}`).join('\n'))
      }

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: structured,
      }
    },
  )

  // 3. vebk_search_catalog
  server.registerTool(
    'vebk_search_catalog',
    {
      title: 'Search @vebk Ecosystem Catalog',
      description:
        'Full-text ranked search across all @vebk components, headless hooks, @vebk/ui/utils utilities, and anti-patterns. Use keywords like "virtual", "BigInt", "draft", "tree", "drill", or "upload".',
      inputSchema: {
        query: z
          .string()
          .min(1, 'Search query must not be empty')
          .max(200)
          .describe('Space-separated keywords to match names, props, slots, hooks, utils, or guardrails'),
        kind: z
          .enum(['all', 'component', 'hook', 'util', 'anti-pattern'])
          .default('all')
          .describe("Limit search scope: 'all', 'component', 'hook', 'util', or 'anti-pattern'"),
        limit: z.number().int().min(1).max(50).default(15).describe('Maximum results to return (1-50)'),
        offset: z.number().int().min(0).default(0).describe('Pagination offset'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const hits = searchCatalog(catalog, params.query, params.kind)
      const total = hits.length
      const pageHits = hits.slice(params.offset, params.offset + params.limit)
      const hasMore = params.offset + pageHits.length < total

      const structured = {
        query: params.query,
        kind: params.kind,
        total,
        count: pageHits.length,
        offset: params.offset,
        has_more: hasMore,
        ...(hasMore ? { next_offset: params.offset + pageHits.length } : {}),
        results: pageHits,
      }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      if (pageHits.length === 0) {
        return {
          content: [
            {
              type: 'text',
              text: `No @vebk entries matched "${params.query}". Try broader terms such as "table", "form", "dialog", "tree", "finance", "chart", or "screen".`,
            },
          ],
          structuredContent: structured,
        }
      }

      const lines = [
        `# Search Results for "${params.query}"`,
        '',
        `Found ${total} match(es) (showing ${pageHits.length}, offset ${params.offset})`,
        '',
      ]
      for (const hit of pageHits) {
        lines.push(`- **[${hit.kind}] ${hit.name}** (\`${hit.package}\`): ${hit.summary}`)
      }
      if (hasMore) {
        lines.push('', `More matches available at \`offset: ${params.offset + pageHits.length}\`.`)
      }

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: structured,
      }
    },
  )

  // 4. vebk_list_hooks_and_utils
  server.registerTool(
    'vebk_list_hooks_and_utils',
    {
      title: 'List @vebk Hooks & Business Utilities',
      description:
        'List all headless Vue hooks (@vebk/ui, @vebk/screen, @vebk/screen-designer) and enterprise utility/adapter groups (@vebk/ui, @vebk/ui/utils, @vebk/screen-geo, @vebk/screen-video, @vebk/screen-designer).',
      inputSchema: {
        section: z
          .enum(['all', 'hooks', 'utils'])
          .default('all')
          .describe("Section to return: 'all', 'hooks', or 'utils'"),
        package: z
          .enum([
            '@vebk/ui',
            '@vebk/ui/utils',
            '@vebk/screen',
            '@vebk/screen-geo',
            '@vebk/screen-video',
            '@vebk/screen-3d',
            '@vebk/screen-designer',
          ])
          .optional()
          .describe('Optional package filter'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const hooks =
        params.section === 'utils'
          ? []
          : catalog.hooks.filter((h) => !params.package || h.package === params.package)
      const utils =
        params.section === 'hooks'
          ? []
          : catalog.utils.filter((u) => !params.package || u.package === params.package)

      const boundaryRules = [
        'Use @vebk/ui/utils for tree conversion, Chinese national-standard form validators, safe Blob/URL downloads, BigInt financial arithmetic, and namespaced TTL storage/URL query sync.',
        'Use es-toolkit / lodash-es for general collection/function helpers (debounce, throttle, groupBy, cloneDeep).',
        'Use dayjs for complex calendar/timezone manipulation and dedicated security SDKs for AES/RSA/SM2/SM4 crypto.',
      ]

      const structured = {
        hooksCount: hooks.length,
        utilsCount: utils.length,
        hooks,
        utils,
        boundaryRules,
      }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const lines = ['# @vebk Headless Hooks & Business Utilities', '']
      if (hooks.length > 0) {
        lines.push(`## Headless Hooks (${hooks.length})`, '')
        for (const h of hooks) {
          lines.push(`- **${h.name}** (\`${h.package}\`): ${h.summary}`)
        }
        lines.push('')
      }
      if (utils.length > 0) {
        lines.push(`## Enterprise Business Utilities & Adapters (${utils.length} groups)`, '')
        for (const u of utils) {
          lines.push(`- **${u.name}** (\`${u.package}\`): ${u.summary}`)
        }
        lines.push('', '## Utility Boundary Rules', ...boundaryRules.map((r) => `- ${r}`))
      }

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: structured,
      }
    },
  )

  // 5. vebk_generate_page_scaffold
  server.registerTool(
    'vebk_generate_page_scaffold',
    {
      title: 'Generate @vebk Page Scaffold',
      description:
        'Generate production-ready Vue 3 <script setup lang="ts"> enterprise page code following @vebk/ui, @vebk/charts, and @vebk/screen best practices.',
      inputSchema: {
        pattern: z
          .enum([
            'crud-table',
            'split-org-crud',
            'step-wizard',
            'tab-settings',
            'analytics-dashboard',
            'big-screen-command',
            'batch-import',
          ])
          .describe('Page architecture pattern to generate'),
        entity_name: z
          .string()
          .min(1)
          .max(40)
          .default('Order')
          .describe("Domain entity name in PascalCase/English, e.g. 'Order', 'Employee', 'Invoice'"),
        fields: z
          .array(z.string().min(1).max(40))
          .max(12)
          .optional()
          .describe("Optional field names for CRUD columns, e.g. ['name', 'status', 'amount']"),
        include_utils: z
          .boolean()
          .default(true)
          .describe('Include @vebk/ui/utils validators and BigInt finance helpers'),
        include_permissions: z
          .boolean()
          .default(true)
          .describe('Include v-permission and action permission guards'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const scaffold = generatePageScaffold({
        pattern: params.pattern as ScaffoldPatternKey,
        entityName: params.entity_name,
        fields: params.fields,
        includeUtils: params.include_utils,
        includePermissions: params.include_permissions,
      })

      const structured = { ...scaffold }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const text = [
        `# ${scaffold.title}`,
        '',
        `- **Suggested filename**: \`${scaffold.filename}\``,
        `- **Required packages**: ${scaffold.packages.map((p) => `\`${p}\``).join(', ')}`,
        '',
        '## Implementation Notes',
        ...scaffold.notes.map((n) => `- ${n}`),
        '',
        '```vue',
        scaffold.code,
        '```',
      ].join('\n')

      return {
        content: [{ type: 'text', text }],
        structuredContent: structured,
      }
    },
  )

  // 6. vebk_audit_code
  server.registerTool(
    'vebk_audit_code',
    {
      title: 'Audit Vue Code Against @vebk Guardrails',
      description:
        'Statically audit a Vue SFC or TypeScript snippet against @vebk/ui, @vebk/charts, @vebk/screen, and @vebk/ui/utils best practices and anti-pattern guardrails.',
      inputSchema: {
        code: z
          .string()
          .min(1, 'Code snippet must not be empty')
          .max(50000)
          .describe('Vue SFC or TypeScript source code to inspect'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const report = auditVebkCode(params.code)
      const structured = { ...report }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const lines = [
        `# @vebk Code Audit Report (Score: ${report.score}/100 | ${report.passed ? 'PASSED' : 'NEEDS FIX'})`,
        '',
        report.summary,
      ]
      if (report.findings.length > 0) {
        lines.push('')
        for (const f of report.findings) {
          lines.push(`- **[${f.severity.toUpperCase()}] \`${f.ruleId}\`**: ${f.message}`)
          lines.push(`  - Recommendation: ${f.recommendation}`)
        }
      }

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: structured,
      }
    },
  )

  // 7. vebk_generate_screen_schema
  server.registerTool(
    'vebk_generate_screen_schema',
    {
      title: 'Generate Standard ScreenSchema JSON',
      description:
        'Generate a validated, prototype-safe @vebk/screen ScreenSchema JSON (with 24-col grid + 1920x1080 canvas coordinates, 9 vector header/panel variants, and ScreenDecoration) from a natural-language business requirement. Zero-edit compatible with /screen-studio and <ScreenRenderer>.',
      inputSchema: {
        prompt: z
          .string()
          .min(2, 'Describe the big-screen scenario (e.g. smart energy, manufacturing, risk, ops, BI)')
          .max(1000)
          .describe('Natural-language description of the target big-screen cockpit'),
        title: z.string().max(80).optional().describe('Optional explicit screen title'),
        industry: z
          .enum([
            'auto',
            'smart-energy',
            'smart-manufacturing',
            'financial-risk',
            'cloud-ops',
            'executive-bi',
            'smart-park',
          ])
          .default('auto')
          .describe('Industry blueprint hint (auto-detected from prompt when set to auto)'),
        theme: z
          .enum(['cyber-dark', 'ops-graphite', 'executive-light'])
          .optional()
          .describe('Optional @vebk/screen theme preset'),
        layout_mode: z
          .enum(['grid', 'canvas'])
          .optional()
          .describe("Layout mode: 'grid' (24-col responsive) or 'canvas' (1920x1080 1:1 absolute coords)"),
        header_variant: z
          .enum([
            'tech',
            'bordered',
            'minimal',
            'cyber-wing',
            'arc-horizon',
            'mecha-bracket',
            'command-ribbon',
            'pulse-wave',
            'holo-crest',
          ])
          .optional()
          .describe('Optional ScreenHeader pure-SVG vector border variant'),
        panel_variant: z
          .enum([
            'tech',
            'glass',
            'clean',
            'chamfer-hud',
            'title-notch',
            'scan-beam',
            'cyber-corners',
            'grid-blueprint',
            'executive-ridge',
          ])
          .optional()
          .describe('Optional default ScreenPanel pure-SVG vector frame variant'),
        animated: z
          .boolean()
          .default(false)
          .describe('Opt-in vector/CSS motion toggle (defaults to false for 7x24 quiet screens)'),
        include_decorations: z
          .boolean()
          .default(true)
          .describe('Include ScreenDecoration section headers and telemetry status badges'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const generated = generateScreenSchemaFromPrompt({
        prompt: params.prompt,
        title: params.title,
        industry: params.industry,
        theme: params.theme,
        layoutMode: params.layout_mode,
        headerVariant: params.header_variant,
        panelVariant: params.panel_variant,
        animated: params.animated,
        includeDecorations: params.include_decorations,
      })

      const structured = { ...generated }
      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const text = [
        `# Generated ScreenSchema (${generated.schema.title})`,
        '',
        `- **Detected industry**: \`${generated.industry}\``,
        `- **Theme / Layout**: \`${generated.schema.theme}\` / \`${generated.schema.layoutMode}\` (\`${generated.schema.nodes.length}\` nodes)`,
        `- **Chrome variants**: header=\`${generated.schema.headerVariant}\`, panel=\`${generated.schema.panelVariant}\`, animated=\`${String(generated.schema.animated)}\``,
        `- **Direct import**: ${generated.studioImportTip}`,
        '',
        '```json',
        generated.json,
        '```',
      ].join('\n')

      return {
        content: [{ type: 'text', text }],
        structuredContent: structured,
      }
    },
  )

  // 8. vebk_validate_screen_schema
  server.registerTool(
    'vebk_validate_screen_schema',
    {
      title: 'Validate ScreenSchema JSON',
      description:
        'Validate a ScreenSchema JSON string or object against @vebk/screen-designer protocol rules, stripping prototype-pollution keys and checking variants, themeTokens (--vebk-screen-*), node coordinates, and widget types.',
      inputSchema: {
        schema: z
          .union([z.string().min(1).max(200000), z.record(z.any())])
          .describe('ScreenSchema JSON string or object to validate'),
        response_format: RESPONSE_FORMAT_SCHEMA,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (params) => {
      const report = validateScreenSchemaForMcp(params.schema)
      const structured = { ...report }

      if (params.response_format === 'json') {
        return {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
        }
      }

      const lines = [
        `# ScreenSchema Validation (${report.valid ? 'VALID' : 'INVALID'})`,
        '',
        `- **Errors**: ${report.errors.length}`,
        `- **Warnings**: ${report.warnings.length}`,
        `- **Stripped unsafe keys**: ${report.strippedUnsafeKeys.length}`,
      ]
      if (report.errors.length) {
        lines.push('', '## Errors', ...report.errors.map((e) => `- ${e}`))
      }
      if (report.warnings.length) {
        lines.push('', '## Warnings', ...report.warnings.map((w) => `- ${w}`))
      }
      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: structured,
      }
    },
  )

  // Resources
  server.registerResource(
    'vebk_llms_txt',
    'vebk://llms.txt',
    {
      title: '@vebk/ui llms.txt Documentation Index',
      description: 'Complete LLM-optimized component, hook, utility, and golden recipe documentation index.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: llmsTxt,
        },
      ],
    }),
  )

  server.registerResource(
    'vebk_component_schema',
    'vebk://component-schema.json',
    {
      title: '@vebk Machine-Readable Component Schema',
      description: 'JSON catalog of all components, props, slots, expose APIs, hooks, utils, and anti-patterns.',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(catalog, null, 2),
        },
      ],
    }),
  )

  server.registerResource(
    'vebk_anti_patterns',
    'vebk://anti-patterns',
    {
      title: '@vebk Enterprise Anti-Patterns & Guardrails',
      description: 'Curated list of architectural boundaries and common mistakes to avoid when writing @vebk apps.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: [
            `# @vebk Guardrails (v${catalog.version})`,
            '',
            ...catalog.antiPatterns.map((rule, idx) => `${idx + 1}. ${rule}`),
          ].join('\n'),
        },
      ],
    }),
  )

  // Prompts
  server.registerPrompt(
    'create_crud_page',
    {
      title: 'Create Enterprise CRUD Page (@vebk/ui)',
      description:
        'Generate an architectural implementation prompt for a Vue 3 CRUD module using ProPageLayout, ProTable, ProForm, useProDialog, and @vebk/ui/utils.',
      argsSchema: {
        entity: z.string().min(1).describe('Business entity name, e.g. Invoice or Employee'),
        fields: z.string().optional().describe('Comma-separated fields, e.g. code,name,status,amount'),
      },
    },
    async ({ entity, fields }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Build an enterprise Vue 3 (<script setup lang="ts">) CRUD management page for "${entity}" using @vebk/ui.`,
              fields ? `Fields to cover: ${fields}.` : 'Include standard code, name, status (dict), amount (money), and actions columns.',
              'Follow these mandatory steps:',
              '1. Call `vebk_get_component` for ProTable, ProForm, and ProDialog to verify exact prop/slot/expose names.',
              '2. Call `vebk_generate_page_scaffold` with pattern="crud-table" as a starting baseline.',
              '3. Use `useProDialog()` inside setup (never bare `openProDialog`) and `@vebk/ui/utils` (`createBusinessValidators`, `safeSum`, `moneyToChinese`).',
              '4. Run `vebk_audit_code` on the final SFC to guarantee 0 guardrail errors.',
            ].join('\n'),
          },
        },
      ],
    }),
  )

  server.registerPrompt(
    'create_big_screen',
    {
      title: 'Create 1920x1080 Big-Screen Cockpit (@vebk/screen)',
      description:
        'Generate a structured prompt to build a 1920x1080 command-center dashboard using @vebk/screen ScreenRenderer and realtime runtime hooks.',
      argsSchema: {
        domain: z.string().min(1).describe('Business domain, e.g. Cloud Ops, Smart Manufacturing, Logistics'),
        theme: z
          .enum(['cyber-dark', 'ops-graphite', 'executive-light'])
          .optional()
          .describe('Built-in @vebk/screen theme preset'),
      },
    },
    async ({ domain, theme }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Design a 1920x1080 real-time big-screen cockpit for "${domain}" using @vebk/screen (theme: ${theme ?? 'cyber-dark'}).`,
              'Steps:',
              '1. Call `vebk_generate_screen_schema` to generate a standard ScreenSchema JSON (ready for /screen-studio and ScreenRenderer).',
              '2. Call `vebk_validate_screen_schema` to guarantee zero schema errors and zero prototype pollution.',
              '3. Call `vebk_generate_page_scaffold` with pattern="big-screen-command" for full Vue SFC wiring with useScreenData / stale-data fallback.',
              '4. Verify the code with `vebk_audit_code`.',
            ].join('\n'),
          },
        },
      ],
    }),
  )

  return server
}

export function getSupportedPackages(): VebkPackageName[] {
  return [
    '@vebk/ui',
    '@vebk/charts',
    '@vebk/screen',
    '@vebk/screen-geo',
    '@vebk/screen-video',
    '@vebk/screen-3d',
    '@vebk/screen-designer',
  ]
}
