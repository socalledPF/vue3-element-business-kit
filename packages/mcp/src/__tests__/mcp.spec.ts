import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { parseScreenSchema } from '@vebk/screen-designer'
import { generateAiArtifacts } from '../../../../internal/build/src/ai-gen'
import {
  auditVebkCode,
  createVebkMcpServer,
  generateScreenSchemaFromPrompt,
  loadVebkCatalog,
  validateScreenSchemaForMcp,
} from '../index'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const cleanupFns: Array<() => Promise<void>> = []

beforeAll(async () => {
  await generateAiArtifacts(rootDir)
})

async function createConnectedClient() {
  const server = createVebkMcpServer()
  const client = new Client({ name: 'vebk-mcp-test-client', version: '1.0.0' })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)])

  cleanupFns.push(async () => {
    await client.close()
    await server.close()
  })

  return client
}

afterEach(async () => {
  while (cleanupFns.length > 0) {
    const fn = cleanupFns.pop()!
    await fn()
  }
})

describe('@vebk/mcp protocol integration (InMemoryTransport)', () => {
  it('exposes all 8 tools, 3 resources, and 2 prompts over MCP JSON-RPC', async () => {
    const client = await createConnectedClient()

    const toolsRes = await client.listTools()
    const toolNames = toolsRes.tools.map((t) => t.name).sort()
    expect(toolNames).toEqual([
      'vebk_audit_code',
      'vebk_generate_page_scaffold',
      'vebk_generate_screen_schema',
      'vebk_get_component',
      'vebk_list_components',
      'vebk_list_hooks_and_utils',
      'vebk_search_catalog',
      'vebk_validate_screen_schema',
    ])
    for (const tool of toolsRes.tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true)
    }

    const resourcesRes = await client.listResources()
    expect(resourcesRes.resources.map((r) => r.uri).sort()).toEqual([
      'vebk://anti-patterns',
      'vebk://component-schema.json',
      'vebk://llms.txt',
    ])

    const promptsRes = await client.listPrompts()
    expect(promptsRes.prompts.map((p) => p.name).sort()).toEqual([
      'create_big_screen',
      'create_crud_page',
    ])
  })

  it('lists and paginates components across all 3 packages', async () => {
    const client = await createConnectedClient()
    const catalog = loadVebkCatalog()

    const page1 = await client.callTool({
      name: 'vebk_list_components',
      arguments: { limit: 10, offset: 0, response_format: 'json' },
    })
    const parsed1 = JSON.parse((page1.content as Array<{ text: string }>)[0].text)
    expect(parsed1.total).toBe(catalog.components.length)
    expect(parsed1.count).toBe(10)
    expect(parsed1.has_more).toBe(true)
    expect(parsed1.next_offset).toBe(10)

    const screenOnly = await client.callTool({
      name: 'vebk_list_components',
      arguments: { package: '@vebk/screen', response_format: 'json' },
    })
    const parsedScreen = JSON.parse((screenOnly.content as Array<{ text: string }>)[0].text)
    expect(parsedScreen.total).toBeGreaterThanOrEqual(11)
    expect(parsedScreen.components.every((c: { package: string }) => c.package === '@vebk/screen')).toBe(true)

    const designerOnly = await client.callTool({
      name: 'vebk_list_components',
      arguments: { package: '@vebk/screen-designer', response_format: 'json' },
    })
    const parsedDesigner = JSON.parse((designerOnly.content as Array<{ text: string }>)[0].text)
    expect(parsedDesigner.total).toBe(1)
    expect(parsedDesigner.components[0].name).toBe('ScreenDesigner')
  })

  it('retrieves component contracts by name/alias and suggests fixes for typos', async () => {
    const client = await createConnectedClient()

    const aliasRes = await client.callTool({
      name: 'vebk_get_component',
      arguments: { name: 'SchemaForm', response_format: 'json' },
    })
    const aliasData = JSON.parse((aliasRes.content as Array<{ text: string }>)[0].text)
    expect(aliasData.found).toBe(true)
    expect(aliasData.component.name).toBe('ProForm')
    expect(aliasData.component.keyProps).toContain('draftKey')

    const designerAliasRes = await client.callTool({
      name: 'vebk_get_component',
      arguments: { name: 'designer', response_format: 'json' },
    })
    const designerAliasData = JSON.parse((designerAliasRes.content as Array<{ text: string }>)[0].text)
    expect(designerAliasData.found).toBe(true)
    expect(designerAliasData.component.name).toBe('ScreenDesigner')
    expect(designerAliasData.component.package).toBe('@vebk/screen-designer')

    const typoRes = await client.callTool({
      name: 'vebk_get_component',
      arguments: { name: 'ProTabel' },
    })
    expect(typoRes.isError).toBe(true)
    expect((typoRes.content as Array<{ text: string }>)[0].text).toContain('ProTable')
  })

  it('searches across components, hooks, and @vebk/ui/utils', async () => {
    const client = await createConnectedClient()

    const res = await client.callTool({
      name: 'vebk_search_catalog',
      arguments: { query: 'BigInt', response_format: 'json' },
    })
    const data = JSON.parse((res.content as Array<{ text: string }>)[0].text)
    expect(data.total).toBeGreaterThanOrEqual(1)
    expect(data.results[0].kind).toBe('util')
    expect(data.results[0].package).toBe('@vebk/ui/utils')

    const hooksRes = await client.callTool({
      name: 'vebk_list_hooks_and_utils',
      arguments: { section: 'all', response_format: 'json' },
    })
    const hooksData = JSON.parse((hooksRes.content as Array<{ text: string }>)[0].text)
    expect(hooksData.hooksCount).toBeGreaterThanOrEqual(15)
    expect(hooksData.utilsCount).toBe(11)

    const diffSearch = await client.callTool({
      name: 'vebk_search_catalog',
      arguments: { query: 'computeStructuredDiff', response_format: 'json' },
    })
    const diffData = JSON.parse((diffSearch.content as Array<{ text: string }>)[0].text)
    expect(diffData.total).toBeGreaterThanOrEqual(1)
    expect(diffData.results[0].package).toBe('@vebk/ui')

    const geoUtilsRes = await client.callTool({
      name: 'vebk_list_hooks_and_utils',
      arguments: { section: 'utils', package: '@vebk/screen-geo', response_format: 'json' },
    })
    const geoUtilsData = JSON.parse((geoUtilsRes.content as Array<{ text: string }>)[0].text)
    expect(geoUtilsData.utilsCount).toBe(1)
    expect(geoUtilsData.utils[0].name).toContain('createEChartsGeoAdapter')
  })

  it('generates valid page scaffolds and audits Vue snippets accurately', async () => {
    const client = await createConnectedClient()

    const scaffoldRes = await client.callTool({
      name: 'vebk_generate_page_scaffold',
      arguments: {
        pattern: 'crud-table',
        entity_name: 'Invoice',
        fields: ['invoiceNo', 'status', 'amount'],
        include_utils: true,
        include_permissions: true,
        response_format: 'json',
      },
    })
    const scaffoldData = JSON.parse((scaffoldRes.content as Array<{ text: string }>)[0].text)
    expect(scaffoldData.filename).toBe('InvoiceManageView.vue')
    expect(scaffoldData.code).toContain('useProDialog')
    expect(scaffoldData.code).toContain("from '@vebk/ui/utils'")

    // Generated scaffold must pass our own guardrail audit with score 100
    const cleanAudit = auditVebkCode(scaffoldData.code)
    expect(cleanAudit.passed).toBe(true)
    expect(cleanAudit.score).toBe(100)

    // P1-06: Special quotes / newlines in custom fields are safely JSON-escaped
    const escapedRes = await client.callTool({
      name: 'vebk_generate_page_scaffold',
      arguments: {
        pattern: 'crud-table',
        entity_name: '123Order',
        fields: ["bad', alert(1), 'x", 'status\nline'],
        response_format: 'json',
      },
    })
    const escapedData = JSON.parse((escapedRes.content as Array<{ text: string }>)[0].text)
    expect(escapedData.filename).toBe('OrderManageView.vue')
    expect(escapedData.code).toContain('prop: "bad\', alert(1), \'x"')
    expect(escapedData.code).toContain('prop: "status\\nline"')

    // Deliberately broken code triggers multiple actionable findings (including Phase 2/3 package boundaries)
    const badSnippet = `
      <script setup lang="ts">
      import { ProChart, openProDialog } from '@vebk/ui'
      import { ScreenDesigner, createEChartsGeoAdapter, createAutoVideoAdapter } from '@vebk/screen'
      import { safeSum } from '@vebk/utils'
      const total = items.reduce((a, b) => a + b.amount, 0)
      openProDialog({ title: 'bad' })
      </script>
    `
    const auditRes = await client.callTool({
      name: 'vebk_audit_code',
      arguments: { code: badSnippet, response_format: 'json' },
    })
    const auditData = JSON.parse((auditRes.content as Array<{ text: string }>)[0].text)
    expect(auditData.passed).toBe(false)
    const ruleIds = auditData.findings.map((f: { ruleId: string }) => f.ruleId)
    expect(ruleIds).toContain('vebk/prefer-use-pro-overlay')
    expect(ruleIds).toContain('vebk/charts-package-boundary')
    expect(ruleIds).toContain('vebk/no-private-workspace-import')
    expect(ruleIds).toContain('vebk/screen-designer-package-boundary')
    expect(ruleIds).toContain('vebk/screen-geo-package-boundary')
    expect(ruleIds).toContain('vebk/screen-video-package-boundary')
  })

  it('serves all 3 MCP resources and renders both prompts', async () => {
    const client = await createConnectedClient()

    const llms = await client.readResource({ uri: 'vebk://llms.txt' })
    const llmsText = (llms.contents[0] as { text: string }).text
    expect(llmsText).toContain('ProTable')
    expect(llmsText).toContain('ScreenDesigner')
    expect(llmsText).toContain('@vebk/screen-geo')
    expect(llmsText).toContain('@vebk/screen-video')

    const schema = await client.readResource({ uri: 'vebk://component-schema.json' })
    const parsedSchema = JSON.parse((schema.contents[0] as { text: string }).text)
    expect(parsedSchema.packages).toEqual([
      '@vebk/ui',
      '@vebk/charts',
      '@vebk/screen',
      '@vebk/screen-geo',
      '@vebk/screen-video',
      '@vebk/screen-3d',
      '@vebk/screen-designer',
    ])

    const anti = await client.readResource({ uri: 'vebk://anti-patterns' })
    expect((anti.contents[0] as { text: string }).text).toContain('ProTable')

    const crudPrompt = await client.getPrompt({
      name: 'create_crud_page',
      arguments: { entity: 'Customer', fields: 'name,status,amount' },
    })
    expect(crudPrompt.messages[0].content.type).toBe('text')
    expect((crudPrompt.messages[0].content as { text: string }).text).toContain('Customer')

    const screenPrompt = await client.getPrompt({
      name: 'create_big_screen',
      arguments: { domain: 'Cloud Ops', theme: 'ops-graphite' },
    })
    expect((screenPrompt.messages[0].content as { text: string }).text).toContain('ops-graphite')
  })

  it('AI-Native 3.0: generates prototype-safe ScreenSchemas passing @vebk/screen-designer parseScreenSchema() and validates untrusted JSON', async () => {
    const client = await createConnectedClient()

    const prompts = [
      { prompt: '搭建智慧能源光伏与储能零碳微网调度大屏', expectedIndustry: 'smart-energy', expectedTheme: 'cyber-dark' },
      { prompt: '智能制造产线 OEE 与安灯告警监控大屏，带车间视频巡检', expectedIndustry: 'smart-manufacturing', expectedTheme: 'ops-graphite' },
      { prompt: '金融风控与反欺诈实时交易监控大厅，亮色政企主题', expectedIndustry: 'financial-risk', expectedTheme: 'executive-light' },
      { prompt: '云原生 SRE 集群 QPS 监控指挥舱，自由画布 1:1 绝对坐标', expectedIndustry: 'cloud-ops', expectedLayout: 'canvas' },
      { prompt: '智慧园区 IOC 安防综合运营指挥大屏', expectedIndustry: 'smart-park' },
      { prompt: '企业集团经营决策 BI 营收大屏', expectedIndustry: 'executive-bi' },
    ]

    for (const item of prompts) {
      const res = await client.callTool({
        name: 'vebk_generate_screen_schema',
        arguments: {
          prompt: item.prompt,
          response_format: 'json',
        },
      })
      const payload = JSON.parse((res.content as Array<{ text: string }>)[0].text)
      expect(payload.industry).toBe(item.expectedIndustry)
      if (item.expectedTheme) expect(payload.schema.theme).toBe(item.expectedTheme)
      if (item.expectedLayout) expect(payload.schema.layoutMode).toBe(item.expectedLayout)
      expect(payload.schema.animated).toBe(false)
      expect(payload.validationSummary.valid).toBe(true)

      // Cross-package check: 100% compatible with @vebk/screen-designer parseScreenSchema()
      const designerParsed = parseScreenSchema(payload.json)
      expect(designerParsed.valid, `Generated schema for ${item.expectedIndustry} failed parseScreenSchema`).toBe(true)
      expect(designerParsed.errors).toEqual([])
      expect(designerParsed.warnings).toEqual([])
    }

    // Prototype pollution & non-screen token stripping via vebk_validate_screen_schema
    const hostileJson = JSON.stringify({
      id: 'hostile-screen',
      title: '恶意注入检测',
      themeTokens: {
        '--vebk-screen-accent': '#00e5ff',
        background: 'url(javascript:alert(1))',
      },
      nodes: [
        {
          id: 'n1',
          type: 'metric-card',
          props: JSON.parse('{"title":"营收","__proto__":{"polluted":true}}'),
        },
      ],
    })
    const valRes = await client.callTool({
      name: 'vebk_validate_screen_schema',
      arguments: { schema: hostileJson, response_format: 'json' },
    })
    const valPayload = JSON.parse((valRes.content as Array<{ text: string }>)[0].text)
    expect(valPayload.valid).toBe(true)
    expect(valPayload.strippedUnsafeKeys).toContain('nodes[0].props.__proto__')
    expect(valPayload.warnings.some((w: string) => w.includes('background'))).toBe(true)
    expect(({} as any).polluted).toBeUndefined()

    // Direct helper exports work identically
    const direct = generateScreenSchemaFromPrompt({ prompt: '光伏微网调度' })
    expect(validateScreenSchemaForMcp(direct.json).valid).toBe(true)
  })

  it('AI-Native 3.0: passes 15-question MCP developer & big-screen evaluation suite', async () => {
    const client = await createConnectedClient()

    const evalChecks: Array<{ id: string; run: () => Promise<void> }> = [
      {
        id: 'Q01-pro-query-builder-contract',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_get_component', arguments: { name: 'ProQueryBuilder', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.found).toBe(true)
          expect(d.component.keyProps).toContain('maxDepth')
        },
      },
      {
        id: 'Q02-pro-table-v16-props',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_get_component', arguments: { name: 'ProTable', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.component.keyProps).toContain('columnDraggable')
          expect(d.component.keyExpose).toContain('reorderColumns')
        },
      },
      {
        id: 'Q03-screen-carousel-contract',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_get_component', arguments: { name: 'ScreenCarousel', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.found).toBe(true)
          expect(d.component.package).toBe('@vebk/screen')
        },
      },
      {
        id: 'Q04-screen-tab-stage-contract',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_get_component', arguments: { name: 'ScreenTabStage', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.found).toBe(true)
          expect(d.component.keyProps).toContain('tabPosition')
        },
      },
      {
        id: 'Q05-screen-decoration-contract',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_get_component', arguments: { name: 'ScreenDecoration', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.found).toBe(true)
          expect(d.component.keyProps).toContain('animated')
        },
      },
      {
        id: 'Q06-screen-designer-phase4a',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_get_component', arguments: { name: 'ScreenDesigner', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.component.keyExpose).toContain('generateSfc')
          expect(d.component.keyProps).toContain('draftKey')
        },
      },
      {
        id: 'Q07-search-alert-hook',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_search_catalog', arguments: { query: 'useScreenAlert', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.total).toBeGreaterThanOrEqual(1)
        },
      },
      {
        id: 'Q08-search-pdf-export',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_search_catalog', arguments: { query: 'exportScreenReport', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.total).toBeGreaterThanOrEqual(1)
        },
      },
      {
        id: 'Q09-search-bigint-finance',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_search_catalog', arguments: { query: 'safeSum', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.results[0].package).toBe('@vebk/ui/utils')
        },
      },
      {
        id: 'Q10-generate-energy-schema',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_generate_screen_schema', arguments: { prompt: '零碳能源光伏微网调度', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(parseScreenSchema(d.json).valid).toBe(true)
        },
      },
      {
        id: 'Q11-generate-canvas-header-variant',
        run: async () => {
          const r = await client.callTool({
            name: 'vebk_generate_screen_schema',
            arguments: { prompt: '制造产线指挥舱', layout_mode: 'canvas', header_variant: 'holo-crest', panel_variant: 'cyber-corners', response_format: 'json' },
          })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.schema.headerVariant).toBe('holo-crest')
          expect(d.schema.panelVariant).toBe('cyber-corners')
          expect(d.schema.layoutMode).toBe('canvas')
        },
      },
      {
        id: 'Q12-validate-rejects-duplicate-ids',
        run: async () => {
          const r = await client.callTool({
            name: 'vebk_validate_screen_schema',
            arguments: {
              schema: { id: 'dup', title: '重复', nodes: [{ id: 'a', type: 'metric-card' }, { id: 'a', type: 'rank-bar' }] },
              response_format: 'json',
            },
          })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.valid).toBe(false)
          expect(d.errors.some((e: string) => e.includes('Duplicate'))).toBe(true)
        },
      },
      {
        id: 'Q13-generate-crud-scaffold-clean-audit',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_generate_page_scaffold', arguments: { pattern: 'split-org-crud', entity_name: 'Department', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(auditVebkCode(d.code).passed).toBe(true)
        },
      },
      {
        id: 'Q14-list-screen-components-count',
        run: async () => {
          const r = await client.callTool({ name: 'vebk_list_components', arguments: { package: '@vebk/screen', response_format: 'json' } })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.total).toBeGreaterThanOrEqual(15)
        },
      },
      {
        id: 'Q15-audit-catches-boundary-violations',
        run: async () => {
          const r = await client.callTool({
            name: 'vebk_audit_code',
            arguments: { code: "import { ProChart } from '@vebk/ui'\nopenProDialog({ title: 'x' })", response_format: 'json' },
          })
          const d = JSON.parse((r.content as Array<{ text: string }>)[0].text)
          expect(d.passed).toBe(false)
        },
      },
    ]

    expect(evalChecks).toHaveLength(15)
    for (const check of evalChecks) {
      await check.run()
    }
  })

  it('AI-Native 3.0: verifies real stdio child-process CLI execution over MCP JSON-RPC', async () => {
    const builtCliPath = path.join(rootDir, 'packages/mcp/dist/cli.mjs')
    const tsxCliPath = path.join(rootDir, 'internal/build/node_modules/tsx/dist/cli.mjs')
    const srcBinPath = path.join(rootDir, 'packages/mcp/src/bin.ts')
    const spawnArgs = existsSync(builtCliPath) ? [builtCliPath] : [tsxCliPath, srcBinPath]

    const transport = new StdioClientTransport({
      command: process.execPath,
      args: spawnArgs,
      cwd: rootDir,
    })
    const client = new Client({ name: 'vebk-mcp-stdio-smoke', version: '1.0.0' })

    try {
      await client.connect(transport)
      const tools = await client.listTools()
      expect(tools.tools.map((t) => t.name)).toContain('vebk_generate_screen_schema')
      expect(tools.tools.map((t) => t.name)).toContain('vebk_validate_screen_schema')

      const genRes = await client.callTool({
        name: 'vebk_generate_screen_schema',
        arguments: { prompt: '金融反欺诈风控监控大屏', response_format: 'json' },
      })
      const parsed = JSON.parse((genRes.content as Array<{ text: string }>)[0].text)
      expect(parsed.industry).toBe('financial-risk')
      expect(parseScreenSchema(parsed.json).valid).toBe(true)
    } finally {
      await client.close()
    }
  }, 20000)
})
