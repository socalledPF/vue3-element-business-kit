import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { generateAiArtifacts } from '../../../../internal/build/src/ai-gen'
import { auditVebkCode, createVebkMcpServer, loadVebkCatalog } from '../index'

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
  it('exposes all 6 tools, 3 resources, and 2 prompts over MCP JSON-RPC', async () => {
    const client = await createConnectedClient()

    const toolsRes = await client.listTools()
    const toolNames = toolsRes.tools.map((t) => t.name).sort()
    expect(toolNames).toEqual([
      'vebk_audit_code',
      'vebk_generate_page_scaffold',
      'vebk_get_component',
      'vebk_list_components',
      'vebk_list_hooks_and_utils',
      'vebk_search_catalog',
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
    expect(hooksData.utilsCount).toBe(10)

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
})
