---
'@vebk/ui': minor
'@vebk/mcp': patch
---

feat(components): deliver v1.5.0 ProTimeline, ProDiff, ProTable resize persistence & syncUrl, and ProUpload chunked/compress pipeline

- **New enterprise workflow & data components**:
  - Add `ProTimeline` (approval flow & audit log timeline with status filters, actor metadata, safe attachment links, collapsible detail payload, reverse ordering, and `maxVisible` expansion).
  - Add `ProDiff` & `computeStructuredDiff` (schema-formatted or recursive deep JSON diff viewer with split/inline toggle, `onlyChanged` filter, summary stats, desensitization, and one-click JSON diff copy).
  - Register `ProTimeline` and `ProDiff` in `VebkResolver`, Volar `global.d.ts`, `llms.txt`, `component-schema.json`, and `@vebk/mcp`.
- **`ProTable` enhancements**:
  - Add `columnResizable` + `@header-dragend` width persistence into `persistenceKey` `localStorage` (reset cleanly by column reset) and `@column-resize` event.
  - Add SSR-safe `syncUrl` (`boolean | ProTableSyncUrlConfig`) powered by `parseQuery` / `stringifyQuery` to restore and sync search params, pagination, and sort state while preserving unrelated URL params and hash.
- **`ProUpload` big-file & media pipeline**:
  - Add standard zero-dep `chunked` upload protocol (`chunkSize`, `threshold`, `concurrency`, `retries`, `getFileId`, `checkUploaded` for instant/resumable upload, `uploadChunk`, `mergeChunks`, and `AbortController` cleanup).
  - Add `compressImage` client-side image compression hook & zero-dep Canvas 2D compressor running before `maxSize` validation.
- **Build optimization**:
  - Properly minify `@vebk/ui/dist/index.full.mjs` via `esbuild` (`transformWithEsbuild`) so CDN/full ESM bundle drops to ~53.4 kB gzip while preserving all exports and all 9 gzip budgets.
