import { ref } from 'vue'
import { defineStore } from 'pinia'
import { listTopNotices, markAllNoticesRead, markNoticeRead } from '@/api/system'
import type { SysNotice } from '@/types/system'

export type AppLocale = 'zh-cn' | 'en'

const LANG_STORAGE_KEY = 'vending_ops_lang'
const SIDEBAR_STORAGE_KEY = 'vending_ops_sidebar_collapsed'

function readSavedLang(): AppLocale {
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY)
    return val === 'en' ? 'en' : 'zh-cn'
  } catch {
    return 'zh-cn'
  }
}

function readSavedSidebar(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export const useAppStore = defineStore('app', () => {
  const lang = ref<AppLocale>(readSavedLang())
  const sidebarCollapsed = ref<boolean>(readSavedSidebar())
  const notices = ref<SysNotice[]>([])
  const unreadCount = ref<number>(0)
  const noticesLoading = ref<boolean>(false)

  function setLang(next: AppLocale): void {
    lang.value = next
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next)
    } catch {
      // Ignore storage error
    }
  }

  function toggleSidebar(force?: boolean): void {
    sidebarCollapsed.value = typeof force === 'boolean' ? force : !sidebarCollapsed.value
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed.value ? '1' : '0')
    } catch {
      // Ignore storage error
    }
  }

  async function fetchTopNotices(): Promise<void> {
    noticesLoading.value = true
    try {
      const res = await listTopNotices({ silentError: true })
      notices.value = res.data ?? []
      unreadCount.value = typeof res.unreadCount === 'number' ? res.unreadCount : 0
    } catch {
      // Keep last known notices on transient failures
    } finally {
      noticesLoading.value = false
    }
  }

  async function markRead(noticeId: number): Promise<void> {
    await markNoticeRead(noticeId)
    const target = notices.value.find((item) => item.noticeId === noticeId)
    if (target && !target.isRead) {
      target.isRead = true
      unreadCount.value = Math.max(0, unreadCount.value - 1)
    }
  }

  async function markAllRead(): Promise<void> {
    const unreadIds = notices.value
      .filter((item) => !item.isRead)
      .map((item) => item.noticeId)
    if (unreadIds.length === 0) return
    await markAllNoticesRead(unreadIds)
    for (const item of notices.value) {
      item.isRead = true
    }
    unreadCount.value = 0
  }

  function resetNotifications(): void {
    notices.value = []
    unreadCount.value = 0
  }

  return {
    lang,
    sidebarCollapsed,
    notices,
    unreadCount,
    noticesLoading,
    setLang,
    toggleSidebar,
    fetchTopNotices,
    markRead,
    markAllRead,
    resetNotifications,
  }
})
