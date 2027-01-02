<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue'
import { ElButton, ElInputNumber, ElMessage } from 'element-plus'
import { Check, Close, Plus, Refresh, Sort } from '@element-plus/icons-vue'
import { useProDialog } from '@vebk/ui'
import type {
  ProActionItem,
  ProFormOption,
  ProFormSchema,
  ProTableColumn,
} from '@vebk/ui'
import {
  createEmailRule,
  createPhoneRule,
  listToTree,
} from '@vebk/ui/utils'
import {
  createDept,
  deleteDept,
  getDept,
  listDepts,
  listDeptsExcludeChild,
  updateDept,
  updateDeptSort,
} from '@/api/system'
import { ApiError } from '@/types/api'
import type { SysDept, SysDeptForm, SysDeptQuery } from '@/types/system'

const dialog = useProDialog()

const loading = ref(false)
const flatDepts = ref<SysDept[]>([])
const queryParams = ref<SysDeptQuery>({})
const isExpandAll = ref(true)
const tableRenderKey = ref(0)

// Quick sort state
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

const deptTreeData = computed<SysDept[]>(() => {
  const sorted = [...flatDepts.value].sort((a, b) => (a.orderNum ?? 0) - (b.orderNum ?? 0))
  return listToTree<SysDept, SysDept>(sorted, {
    idKey: 'deptId',
    parentIdKey: 'parentId',
    pruneEmptyChildren: true,
  })
})

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'deptName',
    label: '部门名称',
    valueType: 'input',
    placeholder: '请输入部门名称',
  },
  {
    prop: 'status',
    label: '部门状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部状态',
  },
]

const columns = computed<ProTableColumn<SysDept>[]>(() => [
  {
    prop: 'deptName',
    label: '部门名称',
    minWidth: 210,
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
        modelValue: sortDraftMap[row.deptId] ?? row.orderNum ?? 0,
        min: 0,
        max: 9999,
        size: 'small',
        controlsPosition: 'right',
        style: 'width: 96px;',
        'onUpdate:modelValue': (val: number | undefined) => {
          sortDraftMap[row.deptId] = typeof val === 'number' && Number.isFinite(val) ? val : 0
        },
      })
    },
  },
  {
    prop: 'leader',
    label: '负责人',
    width: 120,
  },
  {
    prop: 'phone',
    label: '联系电话',
    width: 136,
  },
  {
    prop: 'email',
    label: '电子邮箱',
    minWidth: 170,
  },
  {
    prop: 'status',
    label: '状态',
    width: 96,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  {
    prop: 'createTime',
    label: '创建时间',
    width: 168,
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 196,
    fixed: 'right',
    actionMaxVisible: 3,
    actions: (row): ProActionItem<SysDept>[] => [
      {
        key: 'addChild',
        label: '新增',
        type: 'primary',
        permission: 'system:dept:add',
        onClick: () => openDeptDialog(undefined, row.deptId),
      },
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:dept:edit',
        onClick: () => openDeptDialog(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:dept:remove',
        hidden: row.parentId === 0,
        confirm: {
          mode: 'messagebox',
          title: '确认删除部门',
          message: `确定要删除部门 "${row.deptName}" 吗？若存在下级部门或关联用户将被拦截。`,
          type: 'warning',
        },
        onClick: () => handleDeleteDept(row),
      },
    ],
  },
])

function syncSortMaps(rows: SysDept[]) {
  for (const key of Object.keys(sortDraftMap)) {
    delete sortDraftMap[Number(key)]
    delete sortOriginalMap[Number(key)]
  }
  for (const item of rows) {
    sortDraftMap[item.deptId] = item.orderNum ?? 0
    sortOriginalMap[item.deptId] = item.orderNum ?? 0
  }
}

async function fetchDeptList() {
  loading.value = true
  try {
    const res = await listDepts(queryParams.value)
    flatDepts.value = res.data ?? []
    syncSortMaps(flatDepts.value)
  } finally {
    loading.value = false
  }
}

function handleSearch(values: Record<string, unknown>) {
  queryParams.value = {
    deptName: typeof values.deptName === 'string' ? values.deptName : undefined,
    status: typeof values.status === 'string' ? values.status : undefined,
  }
  void fetchDeptList()
}

function handleReset() {
  queryParams.value = {}
  void fetchDeptList()
}

function toggleExpandAll() {
  isExpandAll.value = !isExpandAll.value
  tableRenderKey.value += 1
}

function enterSortMode() {
  syncSortMaps(flatDepts.value)
  sortMode.value = true
}

function cancelSortMode() {
  syncSortMaps(flatDepts.value)
  sortMode.value = false
}

async function handleSaveSort() {
  const changedIds: number[] = []
  const changedOrders: number[] = []
  for (const item of flatDepts.value) {
    const nextOrder = sortDraftMap[item.deptId]
    if (nextOrder !== undefined && nextOrder !== sortOriginalMap[item.deptId]) {
      changedIds.push(item.deptId)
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
    await updateDeptSort({
      deptIds: changedIds.join(','),
      orderNums: changedOrders.join(','),
    })
    ElMessage.success(`已更新 ${changedIds.length} 个部门的排序`)
    sortMode.value = false
    await fetchDeptList()
  } finally {
    sortSaving.value = false
  }
}

function buildDeptParentOptions(rows: SysDept[]): ProFormOption[] {
  const sorted = [...rows].sort((a, b) => (a.orderNum ?? 0) - (b.orderNum ?? 0))
  const tree = listToTree<SysDept, SysDept>(sorted, {
    idKey: 'deptId',
    parentIdKey: 'parentId',
    pruneEmptyChildren: true,
  })
  const mapNodes = (nodes: SysDept[]): ProFormOption[] =>
    nodes.map((node) => ({
      label: node.deptName,
      value: node.deptId,
      disabled: node.status === '1',
      children: node.children?.length ? mapNodes(node.children) : undefined,
    }))
  return mapNodes(tree)
}

async function openDeptDialog(row?: SysDept, presetParentId?: number) {
  const isEdit = Boolean(row)
  let detail: SysDept | undefined = row
  let parentRows: SysDept[] = []

  try {
    if (isEdit && row) {
      const [detailRes, excludeRes] = await Promise.all([
        getDept(row.deptId),
        listDeptsExcludeChild(row.deptId),
      ])
      detail = detailRes.data ?? row
      parentRows = excludeRes.data ?? []
    } else {
      const listRes = await listDepts()
      parentRows = listRes.data ?? []
    }
  } catch {
    return
  }

  const isRootDept = isEdit && detail?.parentId === 0
  const parentOptions = buildDeptParentOptions(parentRows)
  const defaultRootId = parentRows.find((d) => d.parentId === 0)?.deptId ?? parentRows[0]?.deptId

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        deptId: detail.deptId,
        parentId: detail.parentId,
        deptName: detail.deptName,
        orderNum: detail.orderNum ?? 0,
        leader: detail.leader ?? '',
        phone: detail.phone ?? '',
        email: detail.email ?? '',
        status: detail.status ?? '0',
      }
    : {
        parentId: presetParentId ?? defaultRootId,
        deptName: '',
        orderNum: 0,
        leader: '',
        phone: '',
        email: '',
        status: '0',
      }

  const formSchemas: ProFormSchema[] = [
    {
      prop: 'parentId',
      label: '上级部门',
      valueType: 'tree-select',
      hidden: isRootDept,
      required: !isRootDept,
      colSpan: 24,
      options: parentOptions,
      fieldProps: {
        checkStrictly: true,
        defaultExpandAll: true,
        filterable: true,
        placeholder: '请选择上级部门',
      },
    },
    {
      prop: 'deptName',
      label: '部门名称',
      valueType: 'input',
      required: true,
      colSpan: 12,
      fieldProps: { maxlength: 30, showWordLimit: true },
      rules: [{ max: 30, message: '部门名称长度不能超过 30 个字符', trigger: 'blur' }],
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
      prop: 'leader',
      label: '负责人',
      valueType: 'input',
      colSpan: 12,
      fieldProps: { maxlength: 20 },
    },
    {
      prop: 'phone',
      label: '联系电话',
      valueType: 'input',
      colSpan: 12,
      fieldProps: { maxlength: 11 },
      rules: [createPhoneRule({ required: false })],
    },
    {
      prop: 'email',
      label: '电子邮箱',
      valueType: 'input',
      colSpan: 12,
      fieldProps: { maxlength: 50 },
      rules: [createEmailRule({ required: false })],
    },
    {
      prop: 'status',
      label: '部门状态',
      valueType: 'radio',
      dictType: 'sys_normal_disable',
      colSpan: 12,
    },
  ]

  await dialog.open({
    title: isEdit ? `编辑部门: ${detail?.deptName}` : '新增部门',
    width: '620px',
    formSchemas,
    initialValues,
    formProps: {
      columns: 2,
      labelWidth: '88px',
    },
    onConfirm: async (values) => {
      if (!values) return false
      const payload: SysDeptForm = {
        deptId: isEdit && detail ? detail.deptId : undefined,
        parentId: isRootDept ? 0 : Number(values.parentId ?? 0),
        deptName: String(values.deptName ?? '').trim(),
        orderNum: Number(values.orderNum ?? 0),
        leader: String(values.leader ?? '').trim(),
        phone: String(values.phone ?? '').trim(),
        email: String(values.email ?? '').trim(),
        status: (values.status as '0' | '1') ?? '0',
      }

      try {
        if (isEdit) {
          await updateDept(payload)
          ElMessage.success('部门更新成功')
        } else {
          await createDept(payload)
          ElMessage.success('部门创建成功')
        }
        await fetchDeptList()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleDeleteDept(row: SysDept) {
  try {
    await deleteDept(row.deptId)
    ElMessage.success(`部门 "${row.deptName}" 已删除`)
    await fetchDeptList()
  } catch (err) {
    if (err instanceof ApiError && err.code === 601) {
      return
    }
    throw err
  }
}

onMounted(() => {
  void fetchDeptList()
})
</script>

<template>
  <ProPageLayout
    title="部门管理"
    subtitle="维护组织架构树、部门负责人及联系方式，支持同级快捷调序"
    :card-header="false"
  >
    <div class="vo-stack">
      <ProSearch
        :schemas="searchSchemas"
        :loading="loading"
        :default-collapsed="false"
        :columns="3"
        label-width="76px"
        @search="handleSearch"
        @reset="handleReset"
      />

      <ProTable
        :key="tableRenderKey"
        v-loading="loading"
        :columns="columns"
        :data="deptTreeData"
        row-key="deptId"
        :search="false"
        :pagination="false"
        :tree-props="{ children: 'children' }"
        :default-expand-all="isExpandAll"
        :toolbar="{ refresh: false, density: true, columnSetting: true, fullscreen: true }"
        border
        persistence-key="vending-ops:system-dept"
      >
        <template #toolbar-left>
          <div class="vo-toolbar-group">
            <ElButton
              v-permission="'system:dept:add'"
              type="primary"
              :icon="Plus"
              @click="openDeptDialog()"
            >
              新增部门
            </ElButton>
            <ElButton :icon="Sort" @click="toggleExpandAll">
              {{ isExpandAll ? '全部折叠' : '全部展开' }}
            </ElButton>
            <template v-if="!sortMode">
              <ElButton
                v-permission="'system:dept:edit'"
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
            @click="fetchDeptList"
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
