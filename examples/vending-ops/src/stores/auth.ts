import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getInfo, getRouters, login as apiLogin, logout as apiLogout } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/api/http'
import { filterBackendRouters } from '@/router/viewRegistry'
import { useAppStore } from '@/stores/app'
import { useDictStore } from '@/stores/dict'
import type { LoginPayload, RouterVo } from '@/types/api'
import type { SysUser } from '@/types/system'
import { hasPermission, hasRole } from '@/utils/permission'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(getToken())
  const user = ref<SysUser | null>(null)
  const roles = ref<string[]>([])
  const permissions = ref<string[]>([])
  const routers = ref<RouterVo[]>([])
  const isDefaultModifyPwd = ref<boolean>(false)
  const isPasswordExpired = ref<boolean>(false)
  const sessionLoaded = ref<boolean>(false)

  const isAuthenticated = computed(() => Boolean(token.value))
  const displayName = computed(() => user.value?.nickName || user.value?.userName || '运维人员')
  const avatarPath = computed(() => user.value?.avatar ?? '')

  function can(code?: string | readonly string[] | null, mode: 'some' | 'every' = 'some'): boolean {
    return hasPermission(permissions.value, code, mode)
  }

  function hasRoleCode(
    role?: string | readonly string[] | null,
    mode: 'some' | 'every' = 'some',
  ): boolean {
    return hasRole(roles.value, role, mode)
  }

  async function login(payload: LoginPayload): Promise<void> {
    const res = await apiLogin(payload, { silentError: true })
    setToken(res.token)
    token.value = res.token
    sessionLoaded.value = false
  }

  async function loadSession(): Promise<RouterVo[]> {
    const [infoRes, routerRes] = await Promise.all([getInfo(), getRouters()])
    user.value = infoRes.user
    roles.value = infoRes.roles ?? []
    permissions.value = infoRes.permissions ?? []
    isDefaultModifyPwd.value = Boolean(infoRes.isDefaultModifyPwd)
    isPasswordExpired.value = Boolean(infoRes.isPasswordExpired)
    routers.value = filterBackendRouters(routerRes.data ?? [])
    sessionLoaded.value = true
    return routers.value
  }

  function patchUserProfile(patch: Partial<SysUser>): void {
    if (!user.value) return
    user.value = {
      ...user.value,
      ...patch,
    }
  }

  function clearSession(): void {
    clearToken()
    token.value = ''
    user.value = null
    roles.value = []
    permissions.value = []
    routers.value = []
    isDefaultModifyPwd.value = false
    isPasswordExpired.value = false
    sessionLoaded.value = false
    useDictStore().invalidateDict()
    useAppStore().resetNotifications()
  }

  async function logout(callServer = true): Promise<void> {
    if (callServer && token.value) {
      try {
        await apiLogout()
      } catch {
        // Always proceed with local logout cleanup
      }
    }
    clearSession()
  }

  return {
    token,
    user,
    roles,
    permissions,
    routers,
    isDefaultModifyPwd,
    isPasswordExpired,
    sessionLoaded,
    isAuthenticated,
    displayName,
    avatarPath,
    can,
    hasRoleCode,
    login,
    loadSession,
    patchUserProfile,
    clearSession,
    logout,
  }
})
