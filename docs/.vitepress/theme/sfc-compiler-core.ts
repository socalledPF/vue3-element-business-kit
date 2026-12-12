import * as Vue from 'vue'
import type { Component } from 'vue'
import { compileScript, compileStyle, compileTemplate, parse } from '@vue/compiler-sfc'
import { transform } from 'sucrase'

export interface CompiledSfcResult {
  component: Component | null
  css: string
  error: string | null
  compileMs: number
}

let scopeSeq = 0

function evaluateCjsModule(
  cjsCode: string,
  modules: Record<string, unknown>,
): Record<string, any> {
  const supported = Object.keys(modules)
  const sandboxRequire = (specifier: string): unknown => {
    if (specifier in modules) {
      return modules[specifier]
    }
    throw new Error(
      `Module "${specifier}" is not available in the online Playground sandbox. Supported packages: ${supported.join(', ')}.`,
    )
  }

  const mod: { exports: Record<string, any> } = { exports: {} }
  const fn = new Function('require', 'exports', 'module', cjsCode)
  fn(sandboxRequire, mod.exports, mod)
  return mod.exports
}

export function compileSfcWithModules(
  source: string,
  modules: Record<string, unknown>,
): CompiledSfcResult {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const elapsed = () =>
    Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt),
    )

  try {
    const filename = 'Playground.vue'
    const id = `vebkpg${++scopeSeq}`
    const { descriptor, errors } = parse(source, { filename })

    if (errors.length > 0) {
      const msg = errors.map((e) => e.message).join('\n')
      return { component: null, css: '', error: `SFC Parse Error:\n${msg}`, compileMs: elapsed() }
    }

    const hasScoped = descriptor.styles.some((style) => style.scoped)
    const hasScript = Boolean(descriptor.script || descriptor.scriptSetup)
    const inlineTemplate = Boolean(descriptor.scriptSetup && descriptor.template)

    let componentObj: Record<string, any> = {}

    if (hasScript) {
      const compiledScript = compileScript(descriptor, {
        id,
        inlineTemplate,
        templateOptions: {
          scoped: hasScoped,
          compilerOptions: {
            expressionPlugins: ['typescript'],
          },
        },
      })

      const transformed = transform(compiledScript.content, {
        transforms: ['typescript', 'imports'],
        disableESTransforms: true,
      }).code

      const exportsObj = evaluateCjsModule(transformed, modules)
      componentObj = (exportsObj.default ?? exportsObj) as Record<string, any>
    }

    if (descriptor.template && !inlineTemplate) {
      const compiledTemplate = compileTemplate({
        source: descriptor.template.content,
        filename,
        id,
        scoped: hasScoped,
        compilerOptions: {
          expressionPlugins: ['typescript'],
        },
      })

      if (compiledTemplate.errors.length > 0) {
        const msg = compiledTemplate.errors
          .map((e) => (typeof e === 'string' ? e : e.message))
          .join('\n')
        return {
          component: null,
          css: '',
          error: `Template Compile Error:\n${msg}`,
          compileMs: elapsed(),
        }
      }

      const transformedTpl = transform(compiledTemplate.code, {
        transforms: ['typescript', 'imports'],
        disableESTransforms: true,
      }).code

      const tplExports = evaluateCjsModule(transformedTpl, modules)
      componentObj = {
        ...componentObj,
        render: tplExports.render,
      }
    }

    if (!hasScript && !descriptor.template) {
      return {
        component: null,
        css: '',
        error: 'SFC must include at least a <template> or <script setup> block.',
        compileMs: elapsed(),
      }
    }

    if (hasScoped) {
      componentObj.__scopeId = `data-v-${id}`
    }

    const cssBlocks: string[] = []
    for (const style of descriptor.styles) {
      if (style.scoped) {
        try {
          const styled = compileStyle({
            source: style.content,
            filename,
            id: `data-v-${id}`,
            scoped: true,
          })
          cssBlocks.push(styled.errors.length ? style.content : styled.code)
        } catch {
          cssBlocks.push(style.content)
        }
      } else {
        cssBlocks.push(style.content)
      }
    }

    return {
      component: Vue.markRaw(componentObj as Component),
      css: cssBlocks.join('\n'),
      error: null,
      compileMs: elapsed(),
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return {
      component: null,
      css: '',
      error: message,
      compileMs: elapsed(),
    }
  }
}
