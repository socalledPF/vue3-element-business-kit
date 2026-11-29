# 企业业务工具集 (`@vebk/ui/utils`)

`@vebk/ui/utils` 是面向企业级中后台场景沉淀的**零第三方重依赖、纯 TypeScript、支持按需 Tree-Shaking** 业务工具子路径，与 `ProTable`、`ProForm`、`ProSplitLayout`、`ProUpload` 等组件天然协同。

::: tip 设计与体积边界
- **零主包膨胀**：所有进阶业务工具通过独立子路径 `@vebk/ui/utils` 暴露，不拖累 `@vebk/ui` 主入口全量包体积。
- **不造通用轮子**：集合/函数工具推荐使用 `es-toolkit` / `lodash-es`，复杂日期/时区计算推荐使用 `dayjs`，加解密请使用安全 SDK。
:::

## 按需引入

```ts
import {
  listToTree,
  filterTree,
  createBusinessValidators,
  downloadBlob,
  parseContentDisposition,
  safeSum,
  moneyToChinese,
  formatDuration,
  formatRelativeTime,
  createStorage,
  parseQuery,
  stringifyQuery,
} from '@vebk/ui/utils'
```

---

## 1. 树结构处理 (`tree`)

服务组织架构树、菜单权限树、`ProSplitLayout` 左侧部门树、`ProTable` 树表与级联选择器：

| 方法 | 说明 |
| --- | --- |
| `listToTree(list, options?)` | O(n) 扁平数组转树，支持乱序父子、孤儿节点自动降级为根、自引用防环、自定义字段名与 `pruneEmptyChildren` |
| `treeToList(tree, options?)` | 树拍平，支持 `preorder` 深度优先 / `bfs` 广度优先及循环引用保护 |
| `filterTree(tree, predicate, options?)` | 不可变筛选树，子节点命中时自动保留完整祖先链路 |
| `findTreePath(tree, predicate, options?)` | 查找首个命中节点的 `[根, ..., 目标]` 路径数组 |
| `mapTree(tree, mapper, options?)` | 不可变递归映射节点结构（如将后端字段映射为 `{ value, label, children }`） |

```ts
import { listToTree, filterTree, findTreePath, mapTree } from '@vebk/ui/utils'

const depts = [
  { id: 3, parentId: 1, name: '前端架构组' },
  { id: 1, parentId: 0, name: '研发中心' },
  { id: 2, parentId: 0, name: '商业运营部' },
]

const tree = listToTree(depts)
const matched = filterTree(tree, (node) => node.name.includes('前端'))
const pathIds = findTreePath(tree, (node) => node.id === 3).map((n) => n.id) // [1, 3]
const cascaderOptions = mapTree(tree, (node) => ({ value: node.id, label: node.name }))
```

---

## 2. 业务校验器与表单规则工厂 (`validators`)

内置严格国标校验算法与 Element Plus `FormItemRule` 工厂，直接接入 `ProForm` / `ProStepForm` / `ProTable` 行内编辑：

| 方法 | 说明 |
| --- | --- |
| `isChinesePhone` / `createPhoneRule` | 校验中国大陆 11 位手机号 |
| `isChineseIdCard` / `createIdCardRule` | 严格校验 18 位身份证（含闰年日期与 ISO 7064 MOD 11-2 校验位） |
| `isUnifiedSocialCreditCode` / `createCreditCodeRule` | 严格校验 18 位统一社会信用代码（GB 32100-2015 MOD 31 校验位） |
| `isBankCardLuhn` / `createBankCardRule` | 忽略空格/连字符校验 12-19 位银行卡号（Luhn 算法） |
| `isEmail` / `createEmailRule` | 线性时间防 ReDoS 邮箱格式校验 |
| `createMoneyRangeRule` | 校验金额区间 `[min, max]` 与最大小数位数 `maxDecimals` |
| `checkPasswordStrength` / `createPasswordStrengthRule` | 密码长度与字符类别（大小写/数字/符号）强度评估与校验 |
| `createBusinessValidators(defaults?)` | 聚合工厂，统一预设 `trigger` 后返回全部规则构造器 |

```ts
import { createBusinessValidators } from '@vebk/ui/utils'
import type { ProFormSchema } from '@vebk/ui'

const v = createBusinessValidators({ trigger: 'blur' })

const schemas: ProFormSchema[] = [
  { prop: 'phone', label: '联系手机', rules: [v.phone({ required: true })] },
  { prop: 'idCard', label: '法人身份证', rules: [v.idCard({ required: true })] },
  { prop: 'creditCode', label: '信用代码', rules: [v.creditCode({ required: true })] },
  { prop: 'amount', label: '合同金额', rules: [v.moneyRange({ required: true, min: 0.01, max: 10_000_000 })] },
]
```

---

## 3. 文件大小与安全下载 (`file`)

| 方法 | 说明 |
| --- | --- |
| `formatFileSize(bytes, options?)` | 格式化字节大小为 `B / KB / MB / GB / TB / PB`（默认 1024 进制，可切换十进制） |
| `parseContentDisposition(header, fallback?)` | 从后端响应头安全解析导出文件名，优先支持 RFC 5987 `filename*=UTF-8''...` 并过滤路径穿越字符 |
| `downloadBlob(data, filename, mimeType?)` | 触发浏览器 Blob 文件下载并自动清理 ObjectURL |
| `downloadByUrl(url, filename?, options?)` | 经 `sanitizeUrl` 拦截 `javascript:` 等 XSS 协议后安全触发下载 |

```ts
import { downloadBlob, parseContentDisposition, formatFileSize } from '@vebk/ui/utils'

const filename = parseContentDisposition(res.headers.get('content-disposition'), 'export.xlsx')
downloadBlob(await res.blob(), filename)
formatFileSize(1536) // '1.50 KB'
```

---

## 4. 财务精度计算与展示格式化 (`finance`)

底层基于 `BigInt` 整数缩放实现，彻底规避 `0.1 + 0.2 = 0.30000000000000004` 浮点漂移（`ProTable` 汇总行已默认采用 `safeSum`）：

| 方法 | 说明 |
| --- | --- |
| `safeAdd` / `safeSub` / `safeMul` / `safeDiv` | 精准十进制四则运算（支持数字、数字字符串与科学计数法） |
| `safeSum(values)` | 数组精准求和，自动跳过 `null` / `undefined` / 非法数值 |
| `moneyToChinese(value, emptyText?)` | 人民币财务大写（如 `10050.5` -> `壹万零伍拾元伍角`，`12000` -> `壹万贰仟元整`） |
| `formatDuration(ms, options?)` | 毫秒耗时转易读文本（如 `5040000` -> `1小时24分` / `1h 24m`） |
| `formatRelativeTime(target, options?)` | 相对时间展示（支持过去/未来及 `zh-cn` / `en`，如 `3 分钟前` / `in 2 hours`） |

```ts
import { safeAdd, safeSum, moneyToChinese, formatDuration, formatRelativeTime } from '@vebk/ui/utils'

safeAdd(0.1, 0.2) // 0.3
safeSum([19.9, 0.1, '100.05']) // 120.05
moneyToChinese(123456.78) // '壹拾贰万叁仟肆佰伍拾陆元柒角捌分'
formatDuration(5_040_000) // '1小时24分'
formatRelativeTime(Date.now() - 180_000) // '3 分钟前'
```

---

## 5. 命名空间安全存储与 URL 筛选同步 (`storage` / `query`)

| 方法 | 说明 |
| --- | --- |
| `createStorage(options?)` | 带命名空间前缀与 TTL 过期的 WebStorage 封装；`clear()` 仅清理当前前缀键，SSR 或隐私模式写入失败时自动降级为内存 Map |
| `parseQuery(search, options?)` | 解析 URL 查询串为对象，支持数字/布尔类型还原、重复键或逗号数组格式，内置原型污染防护 |
| `stringifyQuery(params, options?)` | 将表格筛选参数序列化为查询串，默认跳过空值，支持 `Date`、数组格式与键排序 |

```ts
import { createStorage, parseQuery, stringifyQuery } from '@vebk/ui/utils'

const store = createStorage({ prefix: 'cloudpulse:', defaultTtl: 3600_000 })
store.set('table-filters', { status: 'active', dept: 'rd' })

const query = stringifyQuery({ page: 2, status: ['active', 'trial'] }, { addPrefix: true })
// '?page=2&status=active&status=trial'
const parsed = parseQuery(query, { parseNumbers: true })
// { page: 2, status: ['active', 'trial'] }
```
