<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElMessage,
} from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { Key, Lock, Refresh, User } from '@element-plus/icons-vue'
import { getCaptchaImage } from '@/api/auth'
import { mountDynamicRoutes } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { ApiError } from '@/types/api'
import { getApiBase } from '@/utils/asset'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const captchaLoading = ref(false)
const captchaEnabled = ref(true)
const captchaUuid = ref('')
const captchaImgSrc = ref('')
const errorMessage = ref('')

const form = reactive({
  username: '',
  password: '',
  code: '',
})

const rules = computed<FormRules>(() => ({
  username: [{ required: true, message: '请输入登录账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }],
  code: captchaEnabled.value
    ? [{ required: true, message: '请输入计算结果验证码', trigger: 'blur' }]
    : [],
}))

const apiEndpointLabel = computed(() => {
  const base = getApiBase()
  return base === '/dev-api' ? 'https://vending.382382.best/api (via /dev-api)' : base
})

const packageBadges = [
  '@vebk/ui',
  '@vebk/charts',
  '@vebk/screen',
  '@vebk/screen-geo',
  '@vebk/screen-video',
  '@vebk/screen-3d',
  '@vebk/screen-designer',
]

async function fetchCaptcha() {
  captchaLoading.value = true
  try {
    const res = await getCaptchaImage()
    captchaEnabled.value = res.captchaEnabled !== false
    captchaUuid.value = res.uuid ?? ''
    captchaImgSrc.value = res.img ? `data:image/jpeg;base64,${res.img}` : ''
  } catch (err) {
    captchaImgSrc.value = ''
    errorMessage.value =
      err instanceof Error ? `验证码获取失败: ${err.message}` : '验证码服务暂不可用，请点击重试'
  } finally {
    captchaLoading.value = false
  }
}

async function handleSubmit() {
  if (!formRef.value || submitting.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  errorMessage.value = ''

  try {
    await authStore.login({
      username: form.username.trim(),
      password: form.password,
      code: form.code.trim(),
      uuid: captchaUuid.value,
    })

    const backendRouters = await authStore.loadSession()
    mountDynamicRoutes(backendRouters)

    ElMessage.success(`欢迎回来，${authStore.displayName}`)
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/dashboard'
    await router.replace(redirect)
  } catch (err) {
    if (err instanceof ApiError) {
      errorMessage.value = err.message || '登录失败，请检查账号、密码与验证码'
    } else if (err instanceof Error) {
      errorMessage.value = err.message
    } else {
      errorMessage.value = '登录请求失败，请稍后重试'
    }
    form.code = ''
    await fetchCaptcha()
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  void fetchCaptcha()
})
</script>

<template>
  <div class="vo-login-page">
    <section class="vo-login-hero">
      <div class="vo-login-hero-inner">
        <div class="vo-login-brand">
          <span class="vo-login-logo">VO</span>
          <div>
            <div class="vo-login-brand-name">VendingOps</div>
            <div class="vo-login-brand-sub">智能货柜视觉识别与全链路运维平台</div>
          </div>
        </div>

        <h1 class="vo-login-headline">
          面向智能零售终端的企业级运维控制台与实时大屏指挥中心
        </h1>

        <p class="vo-login-lead">
          基于实时云端业务后端直连驱动，完整串联货柜台账、陈列照片人工复核、视觉识别参数调优、巡检团队调度、RBAC 权限治理与全屏指挥大屏。
        </p>

        <div class="vo-login-endpoint">
          <span class="vo-login-dot" />
          <span class="vo-login-endpoint-label">LIVE API:</span>
          <code class="vo-login-endpoint-val">{{ apiEndpointLabel }}</code>
        </div>

        <div class="vo-login-pkgs">
          <span v-for="pkg in packageBadges" :key="pkg" class="vo-login-pkg-chip">
            {{ pkg }}
          </span>
        </div>
      </div>
    </section>

    <section class="vo-login-panel">
      <div class="vo-login-card">
        <div class="vo-login-card-head">
          <h2 class="vo-login-title">账号登录</h2>
          <p class="vo-login-subtitle">请使用已授权的企业运维账号与动态图形验证码登录系统</p>
        </div>

        <ElAlert
          v-if="errorMessage"
          type="error"
          :title="errorMessage"
          show-icon
          :closable="false"
          style="margin-bottom: 18px"
        />

        <ElForm
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          @submit.prevent="handleSubmit"
        >
          <ElFormItem label="登录账号" prop="username">
            <ElInput
              v-model="form.username"
              placeholder="请输入用户名 (如 admin 或操作员账号)"
              autocomplete="username"
              clearable
              :prefix-icon="User"
            />
          </ElFormItem>

          <ElFormItem label="登录密码" prop="password">
            <ElInput
              v-model="form.password"
              type="password"
              placeholder="请输入登录密码"
              autocomplete="current-password"
              show-password
              :prefix-icon="Lock"
              @keyup.enter="handleSubmit"
            />
          </ElFormItem>

          <ElFormItem v-if="captchaEnabled" label="图形验证码" prop="code">
            <div class="vo-captcha-row">
              <ElInput
                v-model="form.code"
                placeholder="请输入计算结果"
                autocomplete="off"
                :prefix-icon="Key"
                @keyup.enter="handleSubmit"
              />
              <button
                type="button"
                class="vo-captcha-box"
                :disabled="captchaLoading"
                title="点击刷新验证码"
                aria-label="点击刷新验证码"
                @click="fetchCaptcha"
              >
                <img
                  v-if="captchaImgSrc"
                  :src="captchaImgSrc"
                  alt="图形验证码"
                  class="vo-captcha-img"
                />
                <span v-else class="vo-captcha-placeholder">
                  <ElIcon><Refresh /></ElIcon>
                  <span>{{ captchaLoading ? '加载中' : '重新获取' }}</span>
                </span>
              </button>
            </div>
          </ElFormItem>

          <ElButton
            type="primary"
            native-type="submit"
            size="large"
            :loading="submitting"
            style="width: 100%; margin-top: 6px"
          >
            {{ submitting ? '正在验证并加载权限...' : '立即登录' }}
          </ElButton>
        </ElForm>

        <div class="vo-login-security-hint">
          安全策略提示: 验证码有效期 2 分钟且单次有效; 连续输错密码 5 次将自动锁定账号 10 分钟，可通过系统监控中的登录日志解锁。
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.vo-login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(380px, 44%) minmax(0, 1fr);
  background-color: var(--vo-canvas-bg);
}

.vo-login-hero {
  position: relative;
  background: radial-gradient(circle at 20% 20%, #1e293b 0%, #0f172a 55%, #090f1d 100%);
  color: #e2e8f0;
  padding: 52px 48px;
  display: flex;
  align-items: center;
  border-right: 1px solid #1e293b;
  overflow: hidden;
}

.vo-login-hero-inner {
  position: relative;
  z-index: 1;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.vo-login-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.vo-login-logo {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--el-color-primary), #2563eb);
  color: #ffffff;
  font-weight: 700;
  font-size: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 24px rgb(37 99 235 / 35%);
}

.vo-login-brand-name {
  font-size: 20px;
  font-weight: 700;
  color: #f8fafc;
}

.vo-login-brand-sub {
  font-size: 12px;
  color: #94a3b8;
  margin-top: 2px;
}

.vo-login-headline {
  margin: 0;
  font-size: 26px;
  line-height: 1.38;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
}

.vo-login-lead {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: #cbd5e1;
}

.vo-login-endpoint {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  background-color: rgb(15 23 42 / 75%);
  border: 1px solid #334155;
  font-size: 12px;
  flex-wrap: wrap;
}

.vo-login-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #22c55e;
  box-shadow: 0 0 0 4px rgb(34 197 94 / 20%);
}

.vo-login-endpoint-label {
  color: #94a3b8;
  font-weight: 600;
}

.vo-login-endpoint-val {
  color: #93c5fd;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

.vo-login-pkgs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #1e293b;
}

.vo-login-pkg-chip {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #334155;
  background-color: rgb(255 255 255 / 4%);
  color: #cbd5e1;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.vo-login-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36px 24px;
}

.vo-login-card {
  width: 100%;
  max-width: 440px;
  background-color: var(--vo-surface-bg);
  border: 1px solid var(--vo-border);
  border-radius: 12px;
  padding: 34px 32px;
  box-shadow: 0 12px 32px rgb(15 23 42 / 6%);
}

.vo-login-card-head {
  margin-bottom: 22px;
}

.vo-login-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--vo-ink);
}

.vo-login-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--vo-ink-muted);
  line-height: 1.5;
}

.vo-captcha-row {
  width: 100%;
  display: flex;
  align-items: stretch;
  gap: 10px;
}

.vo-captcha-box {
  width: 126px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 6px;
  border: 1px solid var(--vo-border);
  background-color: var(--el-fill-color-light);
  padding: 0;
  overflow: hidden;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.vo-captcha-box:hover {
  border-color: var(--el-color-primary);
}

.vo-captcha-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.vo-captcha-placeholder {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--vo-ink-muted);
}

.vo-login-security-hint {
  margin-top: 20px;
  padding: 10px 12px;
  border-radius: 8px;
  background-color: var(--el-fill-color-light);
  font-size: 12px;
  line-height: 1.55;
  color: var(--vo-ink-secondary);
}

@media (max-width: 960px) {
  .vo-login-page {
    grid-template-columns: 1fr;
  }

  .vo-login-hero {
    padding: 32px 24px;
  }
}
</style>
