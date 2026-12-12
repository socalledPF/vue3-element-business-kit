# `@vebk/screen-designer`

Visual low-code big-screen designer and `ScreenSchema` JSON studio for `@vebk/screen`.

## Features

- **Direct `ScreenSchema` & Registry Reuse**: Consumes `listScreenWidgets()` and `registerScreenWidget()` from `@vebk/screen` reactively — host custom widgets appear in the palette immediately.
- **Dual Layout Authoring**: Supports both 24-column responsive **Grid** mode (`layoutMode: 'grid'`) and 1:1 free **Canvas** mode (`layoutMode: 'canvas'`) with pointer drag, corner/edge resize, grid snapping, and magnetic alignment guide lines.
- **Layer & Property Inspector**: Reorder z-index/layers, duplicate/delete widgets, align nodes, inspect widget props, or edit raw JSON props with real-time validation.
- **Live Theme & `ScreenRenderer` Preview**: Switch between `cyber-dark`, `ops-graphite`, and `executive-light` in real time, and toggle live preview rendered directly by `@vebk/screen`'s `ScreenRenderer`.
- **Zero-Edit Round-Trip JSON Protocol**: Exported `ScreenSchema` JSON can be passed directly into `<ScreenRenderer :schema="schema" />` with zero edits.

## Install

```bash
pnpm add @vebk/screen @vebk/screen-designer
```

## Quick Start

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ScreenRenderer } from '@vebk/screen'
import { ScreenDesigner, createDefaultScreenSchema } from '@vebk/screen-designer'
import '@vebk/screen/dist/index.css'
import '@vebk/screen-designer/dist/index.css'

const schema = ref(createDefaultScreenSchema())
</script>

<template>
  <ScreenDesigner v-model="schema" height="760px" />
</template>
```
