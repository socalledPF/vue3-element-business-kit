<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue'
import {
  ElButton,
  ElInputNumber,
  ElMessage,
  ElTag,
} from 'element-plus'
import {
  Check,
  Close,
  Plus,
  Refresh,
  Sort,
} from '@element-plus/icons-vue'
import { useProDrawer } from '@vebk/ui'
import type {
  ProActionItem,
  ProFormOption,
  ProFormSchema,
  ProTableColumn,
} from '@vebk/ui'
import { listToTree } from '@vebk/ui/utils'
import {
  createMenu,
  deleteMenu,
  getMenu,
  getMenuTreeSelect,
  listMenus,
  updateMenu,
  updateMenuSort,
} from '@/api/system'
import { ApiError } from '@/types/api'
import type { TreeSelect } from '@/types/api'
import type { SysMenu, SysMenuForm, SysMenuQuery } from '@/types/system'

const drawer = useProDrawer()

const loading = ref(false)
const flatMenus = ref<SysMenu[]>([])
const queryParams = ref<SysMenuQuery>({})
const isExpandAll = ref(false)
const tableRenderKey = ref(0)

// Quick sort mode
const sortMode = ref(false)
const sortSaving = ref(false)
const sortDraftMap = reactive<Record<number, number>>({})
const sortOriginalMap = reactive<Record<number, number>>({})

const dirtySortCount = computed(() =>
  Object.keys(sortDraftMap).reduce((count, rawId) => {
    const id = Number(rawId)
    return sortDraftMap[id] !== sortOriginalMap[id] ? count + 1 : count
  }, 0),
)

const menuTreeData = computed<SysMenu[]>(() => {
  const sorted = [...flatMenus.value].sort((a, b) => (a.orderNum ?? 0) - (b.orderNum ?? 0))
  return listToTree<SysMenu, SysMenu>(sorted, {
    idKey: 'menuId',
    parentIdKey: 'parentId',
    pruneEmptyChildren: true,
  })
})

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'menuName',
    label: '菜单名称',
    valueType: 'input',
    placeholder: '请输入菜单名称',
  },
  {
    prop: 'status',
    label: '菜单状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部状态',
  },
  {
    prop: 'visible',
    label: '显示状态',
    valueType: 'select',
    dictType: 'sys_show_hide',
    placeholder: '全部',
  },
]

const MENU_TYPE_META: Record<SysMenu['menuType'], { label: string; type: 'primary' | 'success' | 'warning' }> = {
  M: { label: '目录', type: 'primary' },
  C: { label: '菜单', type: 'success' },
  F: { label: '按钮', type: 'warning' },
}

const columns = computed<ProTableColumn<SysMenu>[]>(() => [
  {
    prop: 'menuName',
    label: '菜单名称',
    minWidth: 200,
  },
  {
    prop: 'menuType',
    label: '类型',
    width: 82,
    align: 'center',
    render: ({ row }) => {
      const meta = MENU_TYPE_META[row.menuType] ?? { label: row.menuType, type: 'primary' as const }
      return h(ElTag, { size: 'small', type: meta.type, effect: 'light' }, () => meta.label)
    },
  },
  {
    prop: 'icon',
    label: '图标标识',
    width: 112,
    align: 'center',
    render: ({ row }) =>
      row.icon && row.icon !== '#'
        ? h(ElTag, { size: 'small', type: 'info', effect: 'plain' }, () => row.icon)
        : h('span', { style: 'color: var(--vo-ink-muted)' }, '-'),
  },
  {
    prop: 'orderNum',
    label: '排序',
    width: 132,
    align: 'center',
    render: ({ row }) => {
      if (!sortMode.value) {
        return h('span', { class: 'tabular-nums' }, String(row.orderNum ?? 0))
      }
      return h(ElInputNumber, {
        modelValue: sortDraftMap[row.menuId] ?? row.orderNum ?? 0,
        min: 0,
        max: 9999,
        size: 'small',
        controlsPosition: 'right',
        style: 'width: 96px;',
        'onUpdate:modelValue': (val: number | undefined) => {
          sortDraftMap[row.menuId] = typeof val === 'number' && Number.isFinite(val) ? val : 0
        },
      })
    },
  },
  {
    prop: 'perms',
    label: '权限标识',
    minWidth: 168,
    copyable: true,
  },
  {
    prop: 'component',
    label: '组件路径',
    minWidth: 176,
  },
  {
    prop: 'visible',
    label: '显示状态',
    width: 96,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_show_hide',
  },
  {
    prop: 'status',
    label: '状态',
    width: 92,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  {
    prop: 'createTime',
    label: '创建时间',
    width: 164,
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 196,
    fixed: 'right',
    actionMaxVisible: 3,
    actions: (row): ProActionItem<SysMenu>[] => [
      {
        key: 'addChild',
        label: '新增',
        type: 'primary',
        permission: 'system:menu:add',
        hidden: row.menuType === 'F',
        onClick: () => openMenuDrawer(undefined, row.menuId),
      },
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:menu:edit',
        onClick: () => openMenuDrawer(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:menu:remove',
        confirm: {
          mode: 'messagebox',
          title: '确认删除菜单',
          message: `确定要删除菜单 "${row.menuName}" 吗？若存在子菜单或已分配角色将被拦截。`,
          type: 'warning',
        },
        onClick: () => handleDeleteMenu(row),
      },
    ],
  },
])

function syncSortMaps(rows: SysMenu[]) {
  for (const key of Object.keys(sortDraftMap)) {
    delete sortDraftMap[Number(key)]
    delete sortOriginalMap[Number(key)]
  }
  for (const item of rows) {
    sortDraftMap[item.menuId] = item.orderNum ?? 0
    sortOriginalMap[item.menuId] = item.orderNum ?? 0
  }
}

async function fetchMenuList() {
  loading.value = true
  try {
    const res = await listMenus(queryParams.value)
    flatMenus.value = res.data ?? []
    syncSortMaps(flatMenus.value)
  } finally {
    loading.value = false
  }
}

function handleSearch(values: Record<string, unknown>) {
  queryParams.value = {
    menuName: typeof values.menuName === 'string' ? values.menuName : undefined,
    status: typeof values.status === 'string' ? values.status : undefined,
    visible: typeof values.visible === 'string' ? values.visible : undefined,
  }
  void fetchMenuList()
}

function handleReset() {
  queryParams.value = {}
  void fetchMenuList()
}

function toggleExpandAll() {
  isExpandAll.value = !isExpandAll.value
  tableRenderKey.value += 1
}

function enterSortMode() {
  syncSortMaps(flatMenus.value)
  sortMode.value = true
}

function cancelSortMode() {
  syncSortMaps(flatMenus.value)
  sortMode.value = false
}

async function handleSaveSort() {
  const changedIds: number[] = []
  const changedOrders: number[] = []
  for (const item of flatMenus.value) {
    const nextOrder = sortDraftMap[item.menuId]
    if (nextOrder !== undefined && nextOrder !== sortOriginalMap[item.menuId]) {
      changedIds.push(item.menuId)
      changedOrders.push(nextOrder)
    }
  }
  if (changedIds.length === 0) {
    ElMessage.info('排序未发生变化')
    sortMode.value = false
    return
  }

  sortSaving.value = true
  try {
    await updateMenuSort({
      menuIds: changedIds.join(','),
      orderNums: changedOrders.join(','),
    })
    ElMessage.success(`已更新 ${changedIds.length} 项菜单排序`)
    sortMode.value = false
    await fetchMenuList()
  } finally {
    sortSaving.value = false
  }
}

function mapTreeSelectToOptions(nodes: TreeSelect[]): ProFormOption[] {
  return nodes.map((node) => ({
    label: node.label,
    value: node.id,
    disabled: node.disabled,
    children: node.children?.length ? mapTreeSelectToOptions(node.children) : undefined,
  }))
}

async function openMenuDrawer(row?: SysMenu, presetParentId = 0) {
  const isEdit = Boolean(row)
  let treeRes
  let detail: SysMenu | undefined = row

  try {
    if (isEdit && row) {
      const [tRes, dRes] = await Promise.all([getMenuTreeSelect(), getMenu(row.menuId)])
      treeRes = tRes
      detail = dRes.data ?? row
    } else {
      treeRes = await getMenuTreeSelect()
    }
  } catch {
    return
  }

  const parentOptions: ProFormOption[] = [
    {
      label: '主类目',
      value: 0,
      children: mapTreeSelectToOptions(treeRes.data ?? []),
    },
  ]

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        menuId: detail.menuId,
        parentId: detail.parentId ?? 0,
        menuType: detail.menuType ?? 'M',
        icon: detail.icon ?? '',
        menuName: detail.menuName ?? '',
        orderNum: detail.orderNum ?? 0,
        isFrame: detail.isFrame ?? '1',
        path: detail.path ?? '',
        component: detail.component ?? '',
        routeName: detail.routeName ?? '',
        query: detail.query ?? '',
        perms: detail.perms ?? '',
        isCache: detail.isCache ?? '0',
        visible: detail.visible ?? '0',
        status: detail.status ?? '0',
      }
    : {
        parentId: presetParentId,
        menuType: presetParentId === 0 ? 'M' : 'C',
        icon: '',
        menuName: '',
        orderNum: 0,
        isFrame: '1',
        path: '',
        component: '',
        routeName: '',
        query: '',
        perms: '',
        isCache: '0',
        visible: '0',
        status: '0',
      }

  const formSchemas: ProFormSchema[] = [
    {
      prop: 'parentId',
      label: '上级菜单',
      valueType: 'tree-select',
      required: true,
      colSpan: 24,
      options: parentOptions,
      fieldProps: {
        checkStrictly: true,
        defaultExpandAll: true,
        filterable: true,
        placeholder: '请选择上级菜单',
      },
    },
    {
      prop: 'menuType',
      label: '菜单类型',
      valueType: 'radio',
      required: true,
      colSpan: 24,
      options: [
        { label: '目录 (M)', value: 'M' },
        { label: '菜单 (C)', value: 'C' },
        { label: '按钮 (F)', value: 'F' },
      ],
    },
    {
      prop: 'menuName',
      label: '菜单名称',
      valueType: 'input',
      required: true,
      colSpan: 12,
      fieldProps: { maxlength: 50 },
    },
    {
      prop: 'orderNum',
      label: '显示排序',
      valueType: 'number',
      required: true,
      colSpan: 12,
      fieldProps: { min: 0, max: 9999 },
    },
    {
      prop: 'icon',
      label: '菜单图标',
      valueType: 'input',
      colSpan: 12,
      hidden: (model) => model.menuType === 'F',
      placeholder: '图标名，如 system / user / #',
    },
    {
      prop: 'isFrame',
      label: '是否外链',
      valueType: 'radio',
      colSpan: 12,
      hidden: (model) => model.menuType === 'F',
      options: [
        { label: '是', value: '0' },
        { label: '否', value: '1' },
      ],
    },
    {
      prop: 'path',
      label: '路由地址',
      valueType: 'input',
      colSpan: 12,
      hidden: (model) => model.menuType === 'F',
      required: (model) => model.menuType !== 'F',
      placeholder: '如: user 或 https://...',
    },
    {
      prop: 'component',
      label: '组件路径',
      valueType: 'input',
      colSpan: 12,
      hidden: (model) => model.menuType !== 'C',
      placeholder: '如: system/user/index',
    },
    {
      prop: 'routeName',
      label: '路由名称',
      valueType: 'input',
      colSpan: 12,
      hidden: (model) => model.menuType !== 'C',
      placeholder: '可选，用于 KeepAlive 标识',
    },
    {
      prop: 'query',
      label: '路由参数',
      valueType: 'input',
      colSpan: 12,
      hidden: (model) => model.menuType !== 'C',
      placeholder: '如: {"id": 1}',
    },
    {
      prop: 'perms',
      label: '权限字符',
      valueType: 'input',
      colSpan: 12,
      hidden: (model) => model.menuType === 'M',
      placeholder: '如: system:user:list',
    },
    {
      prop: 'isCache',
      label: '是否缓存',
      valueType: 'radio',
      colSpan: 12,
      hidden: (model) => model.menuType !== 'C',
      options: [
        { label: '缓存', value: '0' },
        { label: '不缓存', value: '1' },
      ],
    },
    {
      prop: 'visible',
      label: '显示状态',
      valueType: 'radio',
      dictType: 'sys_show_hide',
      colSpan: 12,
      hidden: (model) => model.menuType === 'F',
    },
    {
      prop: 'status',
      label: '菜单状态',
      valueType: 'radio',
      dictType: 'sys_normal_disable',
      colSpan: 12,
      hidden: (model) => model.menuType === 'F',
    },
  ]

  await drawer.open({
    title: isEdit ? `编辑菜单: ${detail?.menuName}` : '新增菜单',
    subtitle: '根据目录 (M) / 菜单 (C) / 按钮 (F) 动态切换所需路由与权限字段',
    size: '640px',
    formSchemas,
    initialValues,
    formProps: {
      columns: 2,
      labelWidth: '88px',
    },
    onConfirm: async (values) => {
      if (!values) return false
      const menuType = (values.menuType as 'M' | 'C' | 'F') ?? 'M'
      const payload: SysMenuForm = {
        menuId: isEdit && detail ? detail.menuId : undefined,
        parentId: Number(values.parentId ?? 0),
        menuType,
        menuName: String(values.menuName ?? '').trim(),
        orderNum: Number(values.orderNum ?? 0),
        icon: menuType === 'F' ? undefined : String(values.icon ?? '').trim(),
        isFrame: menuType === 'F' ? '1' : ((values.isFrame as '0' | '1') ?? '1'),
        path: menuType === 'F' ? undefined : String(values.path ?? '').trim(),
        component: menuType === 'C' ? String(values.component ?? '').trim() : undefined,
        routeName: menuType === 'C' ? String(values.routeName ?? '').trim() : undefined,
        query: menuType === 'C' ? String(values.query ?? '').trim() : undefined,
        perms: menuType === 'M' ? undefined : String(values.perms ?? '').trim(),
        isCache: menuType === 'C' ? ((values.isCache as '0' | '1') ?? '0') : '0',
        visible: menuType === 'F' ? '0' : ((values.visible as '0' | '1') ?? '0'),
        status: menuType === 'F' ? '0' : ((values.status as '0' | '1') ?? '0'),
      }

      try {
        if (isEdit) {
          await updateMenu(payload)
          ElMessage.success('菜单更新成功')
        } else {
          await createMenu(payload)
          ElMessage.success('菜单创建成功')
        }
        await fetchMenuList()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleDeleteMenu(row: SysMenu) {
  try {
    await deleteMenu(row.menuId)
    ElMessage.success(`菜单 "${row.menuName}" 已删除`)
    await fetchMenuList()
  } catch (err) {
    // Backend returns code 601 (already displayed as ElMessage.warning by http.ts)
    if (err instanceof ApiError && err.code === 601) {
      return
    }
    throw err
  }
}

onMounted(() => {
  void fetchMenuList()
})
</script>

<template>
  <ProPageLayout
    title="菜单管理"
    subtitle="管理系统目录、路由页面与按钮权限节点，支持树形展开折叠与快捷批量排序"
    :card-header="false"
  >
    <div class="vo-stack">
      <ProSearch
        :schemas="searchSchemas"
        :loading="loading"
        :default-collapsed="false"
        :columns="4"
        label-width="76px"
        @search="handleSearch"
        @reset="handleReset"
      />

      <ProTable
        :key="tableRenderKey"
        v-loading="loading"
        :columns="columns"
        :data="menuTreeData"
        row-key="menuId"
        :search="false"
        :pagination="false"
        :tree-props="{ children: 'children' }"
        :default-expand-all="isExpandAll"
        :toolbar="{ refresh: false, density: true, columnSetting: true, fullscreen: true }"
        border
        persistence-key="vending-ops:system-menu"
      >
        <template #toolbar-left>
          <div class="vo-toolbar-group">
            <ElButton
              v-permission="'system:menu:add'"
              type="primary"
              :icon="Plus"
              @click="openMenuDrawer(undefined, 0)"
            >
              新增菜单
            </ElButton>
            <ElButton :icon="Sort" @click="toggleExpandAll">
              {{ isExpandAll ? '全部折叠' : '全部展开' }}
            </ElButton>
            <template v-if="!sortMode">
              <ElButton
                v-permission="'system:menu:edit'"
                @click="enterSortMode"
              >
                快捷排序
              </ElButton>
            </template>
            <template v-else>
              <ElButton
                type="success"
                :icon="Check"
                :loading="sortSaving"
                @click="handleSaveSort"
              >
                保存排序 ({{ dirtySortCount }})
              </ElButton>
              <ElButton :icon="Close" :disabled="sortSaving" @click="cancelSortMode">
                取消
              </ElButton>
            </template>
          </div>
        </template>

        <template #toolbar-right>
          <ElButton
            link
            :icon="Refresh"
            :loading="loading"
            @click="fetchMenuList"
          >
            刷新
          </ElButton>
        </template>
      </ProTable>
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
