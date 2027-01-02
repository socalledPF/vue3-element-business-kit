import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { clearDictCache } from '@vebk/ui'
import type { DictTagType, VebkDictItem } from '@vebk/ui'
import { getDictDataByType } from '@/api/system'
import type { SysDictData } from '@/types/system'

const VALID_TAG_TYPES = new Set<DictTagType>(['primary', 'success', 'info', 'warning', 'danger'])

function mapTagType(listClass?: string): DictTagType | undefined {
  if (!listClass || listClass === 'default') return 'info'
  return VALID_TAG_TYPES.has(listClass as DictTagType) ? (listClass as DictTagType) : 'info'
}

export function mapSysDictDataToItems(rows: SysDictData[]): VebkDictItem[] {
  return rows.map((item) => ({
    label: item.dictLabel,
    value: item.dictValue,
    tagType: mapTagType(item.listClass),
    disabled: item.status === '1',
    raw: item as unknown as Record<string, unknown>,
  }))
}

export const useDictStore = defineStore('dict', () => {
  const dictMap = reactive<Record<string, VebkDictItem[]>>({})
  const inflight = new Map<string, Promise<VebkDictItem[]>>()

  async function fetchDict(dictType: string, force = false): Promise<VebkDictItem[]> {
    if (!dictType) return []
    if (!force && Array.isArray(dictMap[dictType])) {
      return dictMap[dictType]
    }
    const existing = inflight.get(dictType)
    if (existing) {
      return existing
    }

    const req = getDictDataByType(dictType, { silentError: true })
      .then((res) => {
        const items = mapSysDictDataToItems(res.data ?? [])
        dictMap[dictType] = items
        return items
      })
      .catch(() => {
        return dictMap[dictType] ?? []
      })
      .finally(() => {
        inflight.delete(dictType)
      })

    inflight.set(dictType, req)
    return req
  }

  function getDict(dictType: string): VebkDictItem[] {
    return dictMap[dictType] ?? []
  }

  function getDictLabel(dictType: string, value: unknown, fallback = '-'): string {
    if (value === undefined || value === null || value === '') return fallback
    const items = dictMap[dictType] ?? []
    const matched = items.find((item) => String(item.value) === String(value))
    return matched ? matched.label : String(value)
  }

  function invalidateDict(dictType?: string): void {
    if (dictType) {
      delete dictMap[dictType]
      clearDictCache(dictType)
      return
    }
    for (const key of Object.keys(dictMap)) {
      delete dictMap[key]
    }
    clearDictCache()
  }

  return {
    dictMap,
    fetchDict,
    getDict,
    getDictLabel,
    invalidateDict,
  }
})
