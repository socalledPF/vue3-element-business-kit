import type { BaseEntity, PageQuery, TreeSelect } from './api'

export interface SysDept extends BaseEntity {
  deptId: number
  parentId: number
  ancestors?: string
  deptName: string
  orderNum: number
  leader?: string
  phone?: string
  email?: string
  status?: '0' | '1'
  delFlag?: string
  parentName?: string
  children?: SysDept[]
}

export interface SysDeptForm {
  deptId?: number
  parentId: number
  deptName: string
  orderNum: number
  leader?: string
  phone?: string
  email?: string
  status?: '0' | '1'
}

export interface SysDeptQuery {
  deptId?: number
  parentId?: number
  deptName?: string
  status?: string
}

export interface UpdateDeptSortPayload {
  deptIds: string
  orderNums: string
}

export interface SysPost extends BaseEntity {
  postId: number
  postCode: string
  postName: string
  postSort: number
  status?: '0' | '1'
  flag?: boolean
}

export interface SysPostForm {
  postId?: number
  postCode: string
  postName: string
  postSort: number
  status?: '0' | '1'
  remark?: string
}

export interface SysPostQuery extends PageQuery {
  postCode?: string
  postName?: string
  status?: string
}

export type RoleDataScope = '1' | '2' | '3' | '4' | '5'

export interface SysRole extends BaseEntity {
  roleId: number
  roleName: string
  roleKey: string
  roleSort: number
  dataScope?: RoleDataScope
  menuCheckStrictly?: boolean
  deptCheckStrictly?: boolean
  status?: '0' | '1'
  delFlag?: string
  flag?: boolean
  admin?: boolean
  menuIds?: number[]
  deptIds?: number[]
  permissions?: string[]
}

export interface SysRoleForm {
  roleId?: number
  roleName: string
  roleKey: string
  roleSort: number
  status?: '0' | '1'
  menuCheckStrictly: boolean
  deptCheckStrictly: boolean
  menuIds: number[]
  deptIds?: number[]
  remark?: string
}

export interface RoleDataScopePayload {
  roleId: number
  dataScope: RoleDataScope
  deptCheckStrictly: boolean
  deptIds: number[]
}

export interface SysRoleQuery extends PageQuery {
  roleId?: number
  roleName?: string
  roleKey?: string
  status?: string
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}

export interface RoleAuthUserQuery extends PageQuery {
  roleId: number
  userName?: string
  phonenumber?: string
}

export interface RoleDeptTreeResponse {
  code: number
  msg: string
  checkedKeys: number[]
  depts: TreeSelect[]
}

export interface SysUser extends BaseEntity {
  userId: number
  deptId?: number
  userName: string
  nickName: string
  email?: string
  phonenumber?: string
  sex?: string
  avatar?: string
  password?: string
  status?: '0' | '1'
  delFlag?: string
  loginIp?: string
  loginDate?: string
  pwdUpdateDate?: string
  dept?: SysDept
  roles?: SysRole[]
  roleIds?: number[]
  postIds?: number[]
  roleId?: number
  admin?: boolean
}

export interface SysUserForm {
  userId?: number
  deptId?: number
  userName: string
  nickName: string
  password?: string
  phonenumber?: string
  email?: string
  sex?: string
  status?: '0' | '1'
  postIds?: number[]
  roleIds?: number[]
  remark?: string
}

export interface SysUserQuery extends PageQuery {
  userId?: number
  userName?: string
  phonenumber?: string
  status?: string
  deptId?: number
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}

export interface GetInfoResponse {
  code: number
  msg: string
  user: SysUser
  roles: string[]
  permissions: string[]
  isDefaultModifyPwd?: boolean
  isPasswordExpired?: boolean
}

export interface UserDetailResponse {
  code: number
  msg: string
  data?: SysUser
  postIds?: number[]
  roleIds?: number[]
  posts: SysPost[]
  roles: SysRole[]
}

export interface UserAuthRoleResponse {
  code: number
  msg: string
  user: SysUser
  roles: SysRole[]
}

export interface UserProfileResponse {
  code: number
  msg: string
  data: SysUser
  roleGroup: string
  postGroup: string
}

export interface UserProfileUpdatePayload {
  nickName: string
  email?: string
  phonenumber?: string
  sex?: string
}

export interface UpdatePasswordPayload {
  oldPassword: string
  newPassword: string
}

export interface AvatarUploadResponse {
  code: number
  msg: string
  imgUrl: string
}

export interface SysMenu extends BaseEntity {
  menuId: number
  menuName: string
  parentName?: string
  parentId: number
  orderNum: number
  path?: string
  component?: string
  query?: string
  routeName?: string
  isFrame?: '0' | '1'
  isCache?: '0' | '1'
  menuType: 'M' | 'C' | 'F'
  visible?: '0' | '1'
  status?: '0' | '1'
  perms?: string
  icon?: string
  children?: SysMenu[]
}

export interface SysMenuForm {
  menuId?: number
  parentId: number
  menuType: 'M' | 'C' | 'F'
  icon?: string
  menuName: string
  orderNum: number
  isFrame?: '0' | '1'
  isCache?: '0' | '1'
  visible?: '0' | '1'
  status?: '0' | '1'
  path?: string
  component?: string
  query?: string
  routeName?: string
  perms?: string
}

export interface SysMenuQuery {
  menuName?: string
  visible?: string
  status?: string
}

export interface RoleMenuTreeResponse {
  code: number
  msg: string
  checkedKeys: number[]
  menus: TreeSelect[]
}

export interface UpdateMenuSortPayload {
  menuIds: string
  orderNums: string
}

export interface SysDictType extends BaseEntity {
  dictId: number
  dictName: string
  dictType: string
  status?: '0' | '1'
}

export interface SysDictTypeForm {
  dictId?: number
  dictName: string
  dictType: string
  status?: '0' | '1'
  remark?: string
}

export interface SysDictTypeQuery extends PageQuery {
  dictName?: string
  dictType?: string
  status?: string
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}

export interface SysDictData extends BaseEntity {
  dictCode: number
  dictSort?: number
  dictLabel: string
  dictValue: string
  dictType: string
  cssClass?: string
  listClass?: string
  isDefault?: 'Y' | 'N'
  status?: '0' | '1'
}

export interface SysDictDataForm {
  dictCode?: number
  dictSort?: number
  dictLabel: string
  dictValue: string
  dictType: string
  cssClass?: string
  listClass?: string
  isDefault?: 'Y' | 'N'
  status?: '0' | '1'
  remark?: string
}

export interface SysDictDataQuery extends PageQuery {
  dictType?: string
  dictLabel?: string
  status?: string
}

export interface SysConfig extends BaseEntity {
  configId: number
  configName: string
  configKey: string
  configValue: string
  configType?: 'Y' | 'N'
}

export interface SysConfigForm {
  configId?: number
  configName: string
  configKey: string
  configValue: string
  configType?: 'Y' | 'N'
  remark?: string
}

export interface SysConfigQuery extends PageQuery {
  configName?: string
  configKey?: string
  configType?: string
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}

export interface SysNotice extends BaseEntity {
  noticeId: number
  noticeTitle: string
  noticeType: string
  noticeContent?: string
  status?: '0' | '1'
  isRead?: boolean
}

export interface SysNoticeForm {
  noticeId?: number
  noticeTitle: string
  noticeType: string
  noticeContent?: string
  status?: '0' | '1'
  remark?: string
}

export interface SysNoticeQuery extends PageQuery {
  noticeTitle?: string
  noticeType?: string
  createBy?: string
}

export interface NoticeListTopResponse {
  code: number
  msg: string
  data: SysNotice[]
  unreadCount: number
}
