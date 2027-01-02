import { requestFormUpload, requestJson } from '@/api/http'
import type { AjaxResult, TableDataInfo, TreeSelect } from '@/types/api'
import type {
  AvatarUploadResponse,
  NoticeListTopResponse,
  RoleAuthUserQuery,
  RoleDataScopePayload,
  RoleDeptTreeResponse,
  RoleMenuTreeResponse,
  SysConfig,
  SysConfigForm,
  SysConfigQuery,
  SysDept,
  SysDeptForm,
  SysDeptQuery,
  SysDictData,
  SysDictDataForm,
  SysDictDataQuery,
  SysDictType,
  SysDictTypeForm,
  SysDictTypeQuery,
  SysMenu,
  SysMenuForm,
  SysMenuQuery,
  SysNotice,
  SysNoticeForm,
  SysNoticeQuery,
  SysPost,
  SysPostForm,
  SysPostQuery,
  SysRole,
  SysRoleForm,
  SysRoleQuery,
  SysUser,
  SysUserForm,
  SysUserQuery,
  UpdateDeptSortPayload,
  UpdateMenuSortPayload,
  UpdatePasswordPayload,
  UserAuthRoleResponse,
  UserDetailResponse,
  UserProfileResponse,
  UserProfileUpdatePayload,
} from '@/types/system'
import { downloadFormExport } from '@/utils/export'

function joinIds(ids: number | number[]): string {
  return Array.isArray(ids) ? ids.join(',') : String(ids)
}

// ---------- 1. Users (/system/user) ----------

export function listUsers(query?: SysUserQuery): Promise<TableDataInfo<SysUser>> {
  return requestJson<TableDataInfo<SysUser>>('/system/user/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

/**
 * Pass `userId` for edit (returns `{ data, postIds, roleIds, posts, roles }`),
 * or omit `userId` for create (hits `GET /system/user/` returning `{ posts, roles }`).
 */
export function getUser(userId?: number): Promise<UserDetailResponse> {
  const path = userId !== undefined ? `/system/user/${userId}` : '/system/user/'
  return requestJson<UserDetailResponse>(path, { method: 'GET' })
}

export function createUser(data: SysUserForm): Promise<AjaxResult> {
  const { userId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/user', {
    method: 'POST',
    body: payload,
  })
}

/**
 * Updates user profile/role/post bindings. Never sends `password` per backend contract.
 */
export function updateUser(data: SysUserForm): Promise<AjaxResult> {
  const { password: _omitPwd, ...payload } = data
  return requestJson<AjaxResult>('/system/user', {
    method: 'PUT',
    body: payload,
  })
}

export function deleteUsers(userIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/user/${joinIds(userIds)}`, {
    method: 'DELETE',
  })
}

export function resetUserPwd(userId: number, password: string): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/user/resetPwd', {
    method: 'PUT',
    body: { userId, password },
  })
}

export function changeUserStatus(userId: number, status: '0' | '1'): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/user/changeStatus', {
    method: 'PUT',
    body: { userId, status },
  })
}

export function getUserAuthRole(userId: number): Promise<UserAuthRoleResponse> {
  return requestJson<UserAuthRoleResponse>(`/system/user/authRole/${userId}`, {
    method: 'GET',
  })
}

/**
 * NOTE: Backend expects QUERY params `userId` + comma-separated `roleIds` (NOT JSON body).
 */
export function updateUserAuthRole(userId: number, roleIds: number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/user/authRole', {
    method: 'PUT',
    query: {
      userId,
      roleIds: roleIds.join(','),
    },
  })
}

export function getUserDeptTree(query?: SysDeptQuery): Promise<AjaxResult<TreeSelect[]>> {
  return requestJson<AjaxResult<TreeSelect[]>>('/system/user/deptTree', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function exportUsers(query?: SysUserQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport('/system/user/export', filters as Record<string, unknown>, 'users.xlsx')
}

export function importUsers(file: File, updateSupport = false): Promise<AjaxResult> {
  const formData = new FormData()
  formData.append('file', file)
  return requestFormUpload<AjaxResult>('/system/user/importData', formData, {
    query: { updateSupport },
    silentError: true,
  })
}

export function downloadUserImportTemplate(): Promise<void> {
  return downloadFormExport('/system/user/importTemplate', undefined, 'user_import_template.xlsx')
}

// ---------- 2. Profile (/system/user/profile) ----------

export function getUserProfile(): Promise<UserProfileResponse> {
  return requestJson<UserProfileResponse>('/system/user/profile', {
    method: 'GET',
  })
}

export function updateUserProfile(data: UserProfileUpdatePayload): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/user/profile', {
    method: 'PUT',
    body: data,
  })
}

export function updateUserPwd(data: UpdatePasswordPayload): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/user/profile/updatePwd', {
    method: 'PUT',
    body: data,
  })
}

/**
 * NOTE: Backend expects multipart field name `avatarfile` (NOT `file`).
 */
export function uploadUserAvatar(
  file: File,
  options?: { signal?: AbortSignal },
): Promise<AvatarUploadResponse> {
  const formData = new FormData()
  formData.append('avatarfile', file)
  return requestFormUpload<AvatarUploadResponse>('/system/user/profile/avatar', formData, {
    signal: options?.signal,
  })
}

// ---------- 3. Roles (/system/role) ----------

export function listRoles(query?: SysRoleQuery): Promise<TableDataInfo<SysRole>> {
  return requestJson<TableDataInfo<SysRole>>('/system/role/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getRole(roleId: number): Promise<AjaxResult<SysRole>> {
  return requestJson<AjaxResult<SysRole>>(`/system/role/${roleId}`, {
    method: 'GET',
  })
}

export function getRoleOptionSelect(): Promise<AjaxResult<SysRole[]>> {
  return requestJson<AjaxResult<SysRole[]>>('/system/role/optionselect', {
    method: 'GET',
  })
}

export function createRole(data: SysRoleForm): Promise<AjaxResult> {
  const { roleId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/role', {
    method: 'POST',
    body: payload,
  })
}

export function updateRole(data: SysRoleForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/role', {
    method: 'PUT',
    body: data,
  })
}

export function deleteRoles(roleIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/role/${joinIds(roleIds)}`, {
    method: 'DELETE',
  })
}

export function changeRoleStatus(roleId: number, status: '0' | '1'): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/role/changeStatus', {
    method: 'PUT',
    body: { roleId, status },
  })
}

export function getRoleDeptTree(roleId: number): Promise<RoleDeptTreeResponse> {
  return requestJson<RoleDeptTreeResponse>(`/system/role/deptTree/${roleId}`, {
    method: 'GET',
  })
}

export function updateRoleDataScope(data: RoleDataScopePayload): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/role/dataScope', {
    method: 'PUT',
    body: data,
  })
}

export function exportRoles(query?: SysRoleQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport('/system/role/export', filters as Record<string, unknown>, 'roles.xlsx')
}

export function listAllocatedUsers(query: RoleAuthUserQuery): Promise<TableDataInfo<SysUser>> {
  return requestJson<TableDataInfo<SysUser>>('/system/role/authUser/allocatedList', {
    method: 'GET',
    query: query as unknown as Record<string, unknown>,
  })
}

export function listUnallocatedUsers(query: RoleAuthUserQuery): Promise<TableDataInfo<SysUser>> {
  return requestJson<TableDataInfo<SysUser>>('/system/role/authUser/unallocatedList', {
    method: 'GET',
    query: query as unknown as Record<string, unknown>,
  })
}

/**
 * NOTE: Single cancel uses JSON body `{ userId, roleId }`.
 */
export function cancelAuthUser(userId: number, roleId: number): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/role/authUser/cancel', {
    method: 'PUT',
    body: { userId, roleId },
  })
}

/**
 * NOTE: Batch cancel uses QUERY params `roleId` + comma-separated `userIds` (NOT JSON body).
 */
export function cancelAuthUserAll(roleId: number, userIds: number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/role/authUser/cancelAll', {
    method: 'PUT',
    query: {
      roleId,
      userIds: userIds.join(','),
    },
  })
}

/**
 * NOTE: Batch assign uses QUERY params `roleId` + comma-separated `userIds` (NOT JSON body).
 */
export function selectAuthUserAll(roleId: number, userIds: number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/role/authUser/selectAll', {
    method: 'PUT',
    query: {
      roleId,
      userIds: userIds.join(','),
    },
  })
}

// ---------- 4. Menus (/system/menu) ----------

export function listMenus(query?: SysMenuQuery): Promise<AjaxResult<SysMenu[]>> {
  return requestJson<AjaxResult<SysMenu[]>>('/system/menu/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getMenu(menuId: number): Promise<AjaxResult<SysMenu>> {
  return requestJson<AjaxResult<SysMenu>>(`/system/menu/${menuId}`, {
    method: 'GET',
  })
}

export function getMenuTreeSelect(): Promise<AjaxResult<TreeSelect[]>> {
  return requestJson<AjaxResult<TreeSelect[]>>('/system/menu/treeselect', {
    method: 'GET',
  })
}

export function getRoleMenuTreeSelect(roleId: number): Promise<RoleMenuTreeResponse> {
  return requestJson<RoleMenuTreeResponse>(`/system/menu/roleMenuTreeselect/${roleId}`, {
    method: 'GET',
  })
}

export function createMenu(data: SysMenuForm): Promise<AjaxResult> {
  const { menuId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/menu', {
    method: 'POST',
    body: payload,
  })
}

export function updateMenu(data: SysMenuForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/menu', {
    method: 'PUT',
    body: data,
  })
}

export function deleteMenu(menuId: number): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/menu/${menuId}`, {
    method: 'DELETE',
  })
}

export function updateMenuSort(data: UpdateMenuSortPayload): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/menu/updateSort', {
    method: 'PUT',
    body: data,
  })
}

// ---------- 5. Departments (/system/dept) ----------

export function listDepts(query?: SysDeptQuery): Promise<AjaxResult<SysDept[]>> {
  return requestJson<AjaxResult<SysDept[]>>('/system/dept/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function listDeptsExcludeChild(deptId: number): Promise<AjaxResult<SysDept[]>> {
  return requestJson<AjaxResult<SysDept[]>>(`/system/dept/list/exclude/${deptId}`, {
    method: 'GET',
  })
}

export function getDept(deptId: number): Promise<AjaxResult<SysDept>> {
  return requestJson<AjaxResult<SysDept>>(`/system/dept/${deptId}`, {
    method: 'GET',
  })
}

export function createDept(data: SysDeptForm): Promise<AjaxResult> {
  const { deptId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/dept', {
    method: 'POST',
    body: payload,
  })
}

export function updateDept(data: SysDeptForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/dept', {
    method: 'PUT',
    body: data,
  })
}

export function deleteDept(deptId: number): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/dept/${deptId}`, {
    method: 'DELETE',
  })
}

export function updateDeptSort(data: UpdateDeptSortPayload): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/dept/updateSort', {
    method: 'PUT',
    body: data,
  })
}

// ---------- 6. Posts (/system/post) ----------

export function listPosts(query?: SysPostQuery): Promise<TableDataInfo<SysPost>> {
  return requestJson<TableDataInfo<SysPost>>('/system/post/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getPost(postId: number): Promise<AjaxResult<SysPost>> {
  return requestJson<AjaxResult<SysPost>>(`/system/post/${postId}`, {
    method: 'GET',
  })
}

export function getPostOptionSelect(): Promise<AjaxResult<SysPost[]>> {
  return requestJson<AjaxResult<SysPost[]>>('/system/post/optionselect', {
    method: 'GET',
  })
}

export function createPost(data: SysPostForm): Promise<AjaxResult> {
  const { postId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/post', {
    method: 'POST',
    body: payload,
  })
}

export function updatePost(data: SysPostForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/post', {
    method: 'PUT',
    body: data,
  })
}

export function deletePosts(postIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/post/${joinIds(postIds)}`, {
    method: 'DELETE',
  })
}

export function exportPosts(query?: SysPostQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport('/system/post/export', filters as Record<string, unknown>, 'posts.xlsx')
}

// ---------- 7. Dictionary Types & Data (/system/dict/*) ----------

export function listDictTypes(query?: SysDictTypeQuery): Promise<TableDataInfo<SysDictType>> {
  return requestJson<TableDataInfo<SysDictType>>('/system/dict/type/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getDictType(dictId: number): Promise<AjaxResult<SysDictType>> {
  return requestJson<AjaxResult<SysDictType>>(`/system/dict/type/${dictId}`, {
    method: 'GET',
  })
}

export function getDictTypeOptionSelect(): Promise<AjaxResult<SysDictType[]>> {
  return requestJson<AjaxResult<SysDictType[]>>('/system/dict/type/optionselect', {
    method: 'GET',
  })
}

export function createDictType(data: SysDictTypeForm): Promise<AjaxResult> {
  const { dictId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/dict/type', {
    method: 'POST',
    body: payload,
  })
}

export function updateDictType(data: SysDictTypeForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/dict/type', {
    method: 'PUT',
    body: data,
  })
}

export function deleteDictTypes(dictIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/dict/type/${joinIds(dictIds)}`, {
    method: 'DELETE',
  })
}

export function refreshDictCache(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/dict/type/refreshCache', {
    method: 'DELETE',
  })
}

export function exportDictTypes(query?: SysDictTypeQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/system/dict/type/export',
    filters as Record<string, unknown>,
    'dict_types.xlsx',
  )
}

export function listDictData(query?: SysDictDataQuery): Promise<TableDataInfo<SysDictData>> {
  return requestJson<TableDataInfo<SysDictData>>('/system/dict/data/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getDictData(dictCode: number): Promise<AjaxResult<SysDictData>> {
  return requestJson<AjaxResult<SysDictData>>(`/system/dict/data/${dictCode}`, {
    method: 'GET',
  })
}

export function getDictDataByType(
  dictType: string,
  options?: { silentError?: boolean },
): Promise<AjaxResult<SysDictData[]>> {
  return requestJson<AjaxResult<SysDictData[]>>(
    `/system/dict/data/type/${encodeURIComponent(dictType)}`,
    {
      method: 'GET',
      silentError: options?.silentError,
    },
  )
}

export function createDictData(data: SysDictDataForm): Promise<AjaxResult> {
  const { dictCode: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/dict/data', {
    method: 'POST',
    body: payload,
  })
}

export function updateDictData(data: SysDictDataForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/dict/data', {
    method: 'PUT',
    body: data,
  })
}

export function deleteDictData(dictCodes: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/dict/data/${joinIds(dictCodes)}`, {
    method: 'DELETE',
  })
}

export function exportDictData(query?: SysDictDataQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/system/dict/data/export',
    filters as Record<string, unknown>,
    'dict_data.xlsx',
  )
}

// ---------- 8. Configs (/system/config) ----------

export function listConfigs(query?: SysConfigQuery): Promise<TableDataInfo<SysConfig>> {
  return requestJson<TableDataInfo<SysConfig>>('/system/config/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getConfig(configId: number): Promise<AjaxResult<SysConfig>> {
  return requestJson<AjaxResult<SysConfig>>(`/system/config/${configId}`, {
    method: 'GET',
  })
}

/**
 * NOTE: Backend returns the parameter value in `res.msg`, NOT `res.data`.
 */
export function getConfigByKey(configKey: string): Promise<AjaxResult<string>> {
  return requestJson<AjaxResult<string>>(
    `/system/config/configKey/${encodeURIComponent(configKey)}`,
    { method: 'GET' },
  )
}

export function createConfig(data: SysConfigForm): Promise<AjaxResult> {
  const { configId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/config', {
    method: 'POST',
    body: payload,
  })
}

export function updateConfig(data: SysConfigForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/config', {
    method: 'PUT',
    body: data,
  })
}

export function deleteConfigs(configIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/config/${joinIds(configIds)}`, {
    method: 'DELETE',
  })
}

export function refreshConfigCache(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/config/refreshCache', {
    method: 'DELETE',
  })
}

export function exportConfigs(query?: SysConfigQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/system/config/export',
    filters as Record<string, unknown>,
    'configs.xlsx',
  )
}

// ---------- 9. Notices (/system/notice) ----------

export function listNotices(query?: SysNoticeQuery): Promise<TableDataInfo<SysNotice>> {
  return requestJson<TableDataInfo<SysNotice>>('/system/notice/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getNotice(noticeId: number): Promise<AjaxResult<SysNotice>> {
  return requestJson<AjaxResult<SysNotice>>(`/system/notice/${noticeId}`, {
    method: 'GET',
  })
}

export function createNotice(data: SysNoticeForm): Promise<AjaxResult> {
  const { noticeId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/system/notice', {
    method: 'POST',
    body: payload,
  })
}

export function updateNotice(data: SysNoticeForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/notice', {
    method: 'PUT',
    body: data,
  })
}

export function deleteNotices(noticeIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/system/notice/${joinIds(noticeIds)}`, {
    method: 'DELETE',
  })
}

export function listTopNotices(options?: {
  silentError?: boolean
}): Promise<NoticeListTopResponse> {
  return requestJson<NoticeListTopResponse>('/system/notice/listTop', {
    method: 'GET',
    silentError: options?.silentError,
  })
}

/**
 * NOTE: Backend expects QUERY/FORM param `noticeId` (NOT JSON body).
 */
export function markNoticeRead(noticeId: number): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/system/notice/markRead', {
    method: 'POST',
    query: { noticeId },
  })
}

/**
 * NOTE: Backend expects QUERY/FORM param `ids` as comma-separated string (NOT JSON body).
 */
export function markAllNoticesRead(ids: number[] | string): Promise<AjaxResult> {
  const idStr = Array.isArray(ids) ? ids.join(',') : ids
  return requestJson<AjaxResult>('/system/notice/markReadAll', {
    method: 'POST',
    query: { ids: idStr },
  })
}
