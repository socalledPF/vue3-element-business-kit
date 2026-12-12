# `@vebk/mcp`

Official local **Model Context Protocol (MCP)** server for `@vebk/ui`, `@vebk/charts`, `@vebk/screen`, and `@vebk/ui/utils`.

Bundled with self-contained `component-schema.json` and `llms.txt` snapshots so Cursor, Claude Code, Antigravity, Windsurf, and VS Code can inspect exact component contracts, generate compliant enterprise Vue 3 pages, and statically audit code completely offline.

## IDE Configuration

### Cursor / Antigravity / Windsurf (`mcp.json`)

```json
{
  "mcpServers": {
    "vebk": {
      "command": "npx",
      "args": ["-y", "@vebk/mcp"]
    }
  }
}
```

### Claude Code CLI

```bash
claude mcp add vebk -- npx -y @vebk/mcp
```

## Tools

| Tool | Description |
| :--- | :--- |
| `vebk_list_components` | List components by package (`@vebk/ui`, `@vebk/charts`, `@vebk/screen`) or category with pagination |
| `vebk_get_component` | Inspect exact Props, Slots, Expose methods, Resolver hint, and guardrails (supports aliases & fuzzy suggestions) |
| `vebk_search_catalog` | Ranked search across components, hooks, `@vebk/ui/utils`, and anti-patterns |
| `vebk_list_hooks_and_utils` | Browse all 12 headless hooks and 5 `@vebk/ui/utils` business utility modules with boundary rules |
| `vebk_generate_page_scaffold` | Generate Vue 3 `<script setup lang="ts">` scaffolds for 7 enterprise page patterns |
| `vebk_audit_code` | Statically audit Vue/TS code for `@vebk/*` boundary, overlay, precision, and best-practice issues |

## Resources & Prompts

- **Resources**: `vebk://llms.txt`, `vebk://component-schema.json`, `vebk://anti-patterns`
- **Prompts**: `create_crud_page`, `create_big_screen`
