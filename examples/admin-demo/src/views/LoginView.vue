<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElButton, ElMessage } from 'element-plus'
import type { ProForm, ProFormSchema } from '@vebk/ui'
import { loginAs, ROLE_LIST } from '../store/auth'
import type { RoleKey } from '../store/auth'

const router = useRouter()
const route = useRoute()
const formRef = ref<InstanceType<typeof ProForm>>()
const selectedRole = ref<RoleKey>('admin')
const submitting = ref(false)

const loginSchemas: ProFormSchema[] = [
  {
    prop: 'account',
    label: '企业账号',
    required: true,
    defaultValue: 'lin.zhiyuan@cloudpulse.io',
    placeholder: '请输入企业邮箱或工号',
  },
  {
    prop: 'password',
    label: '访问密码',
    required: true,
    defaultValue: 'CloudPulse@2026',
    placeholder: '请输入密码',
    fieldProps: { type: 'password', showPassword: true },
  },
  {
    prop: 'role',
    label: '登录视角',
    valueType: 'radio',
    defaultValue: 'admin',
    options: ROLE_LIST.map((r) => ({ label: r.name, value: r.key })),
  },
]

async function enterConsole(role: RoleKey) {
  submitting.value = true
  await new Promise((r) => setTimeout(r, 150))
  loginAs(role)
  submitting.value = false
  const meta = ROLE_LIST.find((r) => r.key === role)
  ElMessage.success(`已作为「${meta?.name}」登录 CloudPulse 控制台`)
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
  await router.replace(redirect)
}

async function handleSubmit(values: Record<string, any>) {
  const role = (values.role as RoleKey) || selectedRole.value
  await enterConsole(role)
}

function quickLogin(role: RoleKey) {
  selectedRole.value = role
  void enterConsole(role)
}
</script>

<template>
  <div class="login-page">
    <section class="login-hero">
      <div class="login-hero-inner">
        <div class="login-brand">
          <span class="login-logo">CP</span>
          <div>
            <div class="login-brand-name">CloudPulse Console</div>
            <div class="login-brand-sub">企业云资源与运营管理平台</div>
          </div>
        </div>

        <h1 class="login-headline">
          面向企业中后台与大屏监控的一体化前端参考实现
        </h1>
        <p class="login-lead">
          本项目作为完全独立的外部消费者应用，直接安装并按需引入发布在 npm 上的
          <code>@vebk/ui</code>、<code>@vebk/charts</code> 与 <code>@vebk/screen</code>。
        </p>

        <div class="login-metrics">
          <div class="login-metric">
            <div class="login-metric-val tabular-nums">18</div>
            <div class="login-metric-label">@vebk/ui 业务组件</div>
          </div>
          <div class="login-metric">
            <div class="login-metric-val tabular-nums">2</div>
            <div class="login-metric-label">@vebk/charts 看板组件</div>
          </div>
          <div class="login-metric">
            <div class="login-metric-val tabular-nums">12</div>
            <div class="login-metric-label">@vebk/screen 大屏组件</div>
          </div>
        </div>

        <div class="login-stack-note">
          通过 <code>VebkResolver</code> / <code>VebkChartsResolver</code> /
          <code>VebkScreenResolver</code> 自动按需加载组件与 CSS，支持 6 套品牌主题、暗黑模式与中英文无缝切换。
        </div>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <h2 class="login-title">登录控制台</h2>
        <p class="login-subtitle">输入演示凭据登录，或直接点击下方角色卡片一键体验不同 RBAC 权限视角</p>

        <ProForm
          ref="formRef"
          :schemas="loginSchemas"
          label-position="top"
          show-footer
          :submit-loading="submitting"
          submit-text="进入控制台"
          @submit="handleSubmit"
        >
          <template #footer="{ submit, loading }">
            <ElButton
              type="primary"
              size="large"
              style="width: 100%"
              :loading="loading"
              @click="submit"
            >
              进入控制台
            </ElButton>
          </template>
        </ProForm>

        <div class="login-divider">
          <span>一键切换角色体验 RBAC 权限效果</span>
        </div>

        <div class="login-role-grid">
          <button
            v-for="role in ROLE_LIST"
            :key="role.key"
            type="button"
            class="login-role-btn"
            @click="quickLogin(role.key)"
          >
            <div class="login-role-head">
              <span class="login-role-name">{{ role.name }}</span>
              <span class="login-role-user">{{ role.userName }}</span>
            </div>
            <div class="login-role-desc">{{ role.description }}</div>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(360px, 42%) minmax(0, 1fr);
  background-color: var(--cp-canvas-bg);
}

.login-hero {
  background-color: #0f172a;
  color: #e2e8f0;
  padding: 48px 44px;
  display: flex;
  align-items: center;
  border-right: 1px solid #1e293b;
}

.login-hero-inner {
  max-width: 440px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.login-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.login-logo {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  background-color: var(--el-color-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.login-brand-name {
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
}

.login-brand-sub {
  font-size: 12px;
  color: #94a3b8;
}

.login-headline {
  margin: 0;
  font-size: 26px;
  line-height: 1.35;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
}

.login-lead {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: #cbd5e1;
}

.login-lead code,
.login-stack-note code {
  padding: 1px 6px;
  border-radius: 4px;
  background-color: rgb(255 255 255 / 10%);
  color: #93c5fd;
  font-size: 12px;
}

.login-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 16px 0;
  border-top: 1px solid #1e293b;
  border-bottom: 1px solid #1e293b;
}

.login-metric-val {
  font-size: 24px;
  font-weight: 700;
  color: #ffffff;
}

.login-metric-label {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
}

.login-stack-note {
  font-size: 12px;
  line-height: 1.65;
  color: #94a3b8;
}

.login-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36px 24px;
}

.login-card {
  width: 100%;
  max-width: 460px;
  background-color: var(--cp-surface-bg);
  border: 1px solid var(--cp-border);
  border-radius: 10px;
  padding: 32px;
}

.login-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--cp-ink);
}

.login-subtitle {
  margin: 6px 0 22px;
  font-size: 13px;
  color: var(--cp-ink-muted);
  line-height: 1.5;
}

.login-divider {
  margin: 22px 0 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--cp-ink-muted);
}

.login-divider::before,
.login-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background-color: var(--cp-border);
}

.login-role-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.login-role-btn {
  width: 100%;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--cp-border);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.login-role-btn:hover {
  border-color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.login-role-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 3px;
}

.login-role-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--cp-ink);
}

.login-role-user {
  font-size: 12px;
  color: var(--el-color-primary);
  font-weight: 500;
}

.login-role-desc {
  font-size: 11px;
  color: var(--cp-ink-muted);
  line-height: 1.4;
}

@media (max-width: 900px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .login-hero {
    padding: 28px 24px;
  }
}
</style>
