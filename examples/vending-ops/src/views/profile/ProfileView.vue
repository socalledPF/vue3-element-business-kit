<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  ElButton,
  ElCard,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElProgress,
  ElRadio,
  ElRadioGroup,
  ElTabPane,
  ElTabs,
  ElTag,
} from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import type { ProDescriptionItem, ProUploadRequestOptions, ProUploadResponse } from '@vebk/ui'
import { checkPasswordStrength, createEmailRule, createPhoneRule } from '@vebk/ui/utils'
import {
  getUserProfile,
  updateUserProfile,
  updateUserPwd,
  uploadUserAvatar,
} from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { SysUser } from '@/types/system'
import { resolveAssetUrl } from '@/utils/asset'

const authStore = useAuthStore()
const dictStore = useDictStore()

const loading = ref(false)
const activeTab = ref('basic')
const profileUser = ref<SysUser | null>(null)
const roleGroup = ref('')
const postGroup = ref('')
const avatarModel = ref('')

const infoFormRef = ref<FormInstance>()
const infoSaving = ref(false)
const infoForm = reactive({
  nickName: '',
  phonenumber: '',
  email: '',
  sex: '0',
})

const pwdFormRef = ref<FormInstance>()
const pwdSaving = ref(false)
const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const sexOptions = computed(() => {
  const items = dictStore.getDict('sys_user_sex')
  if (items.length > 0) return items
  return [
    { label: '男', value: '0' },
    { label: '女', value: '1' },
    { label: '未知', value: '2' },
  ]
})

const infoRules: FormRules = {
  nickName: [
    { required: true, message: '请输入用户昵称', trigger: 'blur' },
    { max: 30, message: '昵称长度不能超过 30 个字符', trigger: 'blur' },
  ],
  phonenumber: [createPhoneRule({ required: false })],
  email: [createEmailRule({ required: false })],
}

const pwdStrength = computed(() =>
  checkPasswordStrength(pwdForm.newPassword, {
    minLength: 8,
    maxLength: 20,
    minCategories: 3,
  }),
)

const pwdStrengthPercent = computed(() => {
  if (!pwdForm.newPassword) return 0
  return Math.min(100, Math.round((pwdStrength.value.score / 5) * 100))
})

const pwdStrengthColor = computed(() => {
  if (pwdStrength.value.level === 'strong') return '#0f9d58'
  if (pwdStrength.value.level === 'medium') return '#d97706'
  return '#dc2626'
})

const pwdStrengthLabel = computed(() => {
  if (!pwdForm.newPassword) return '待评估'
  if (pwdStrength.value.level === 'strong') return '强'
  if (pwdStrength.value.level === 'medium') return '中'
  return '弱'
})

const missingLabels: Record<string, string> = {
  length: '8-20 位长度',
  lower: '小写字母',
  upper: '大写字母',
  digit: '数字',
  symbol: '特殊符号',
}

const pwdRules: FormRules = {
  oldPassword: [{ required: true, message: '请输入当前旧密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 20, message: '密码长度需在 6 到 20 个字符之间', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次确认新密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== pwdForm.newPassword) {
          callback(new Error('两次输入的新密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
}

const profileDescItems: ProDescriptionItem[] = [
  { prop: 'userName', label: '登录账号', copyable: true },
  { prop: 'deptName', label: '所属部门' },
  { prop: 'roleGroup', label: '所属角色' },
  { prop: 'postGroup', label: '所属岗位' },
  { prop: 'phonenumber', label: '手机号码' },
  { prop: 'email', label: '电子邮箱' },
  { prop: 'loginIp', label: '最近登录 IP' },
  { prop: 'loginDate', label: '最近登录时间' },
  { prop: 'createTime', label: '创建时间' },
]

const profileDescData = computed(() => ({
  userName: profileUser.value?.userName || '-',
  deptName: profileUser.value?.dept?.deptName || '-',
  roleGroup: roleGroup.value || '-',
  postGroup: postGroup.value || '-',
  phonenumber: profileUser.value?.phonenumber || '-',
  email: profileUser.value?.email || '-',
  loginIp: profileUser.value?.loginIp || '-',
  loginDate: profileUser.value?.loginDate || '-',
  createTime: profileUser.value?.createTime || '-',
}))

async function handleAvatarUpload(
  options: ProUploadRequestOptions,
): Promise<ProUploadResponse> {
  options.onProgress?.(35)
  const res = await uploadUserAvatar(options.file, { signal: options.signal })
  options.onProgress?.(100)
  const resolved = resolveAssetUrl(res.imgUrl)
  avatarModel.value = resolved
  if (profileUser.value) {
    profileUser.value.avatar = res.imgUrl
  }
  authStore.patchUserProfile({ avatar: res.imgUrl })
  ElMessage.success('头像更新成功')
  return {
    url: resolved,
    name: options.file.name,
    raw: res,
  }
}

async function loadProfile() {
  loading.value = true
  try {
    await dictStore.fetchDict('sys_user_sex')
    const res = await getUserProfile()
    profileUser.value = res.data
    roleGroup.value = res.roleGroup || ''
    postGroup.value = res.postGroup || ''
    avatarModel.value = resolveAssetUrl(res.data?.avatar)
    infoForm.nickName = res.data?.nickName || ''
    infoForm.phonenumber = res.data?.phonenumber || ''
    infoForm.email = res.data?.email || ''
    infoForm.sex = res.data?.sex ?? '0'
  } finally {
    loading.value = false
  }
}

async function handleSaveInfo() {
  if (!infoFormRef.value || infoSaving.value) return
  const valid = await infoFormRef.value.validate().catch(() => false)
  if (!valid) return

  infoSaving.value = true
  try {
    await updateUserProfile({
      nickName: infoForm.nickName.trim(),
      phonenumber: infoForm.phonenumber.trim(),
      email: infoForm.email.trim(),
      sex: infoForm.sex,
    })
    if (profileUser.value) {
      profileUser.value.nickName = infoForm.nickName.trim()
      profileUser.value.phonenumber = infoForm.phonenumber.trim()
      profileUser.value.email = infoForm.email.trim()
      profileUser.value.sex = infoForm.sex
    }
    authStore.patchUserProfile({
      nickName: infoForm.nickName.trim(),
      phonenumber: infoForm.phonenumber.trim(),
      email: infoForm.email.trim(),
      sex: infoForm.sex,
    })
    ElMessage.success('个人资料已保存')
  } finally {
    infoSaving.value = false
  }
}

async function handleSavePassword() {
  if (!pwdFormRef.value || pwdSaving.value) return
  const valid = await pwdFormRef.value.validate().catch(() => false)
  if (!valid) return

  pwdSaving.value = true
  try {
    await updateUserPwd({
      oldPassword: pwdForm.oldPassword,
      newPassword: pwdForm.newPassword,
    })
    ElMessage.success('密码修改成功，下次登录请使用新密码')
    pwdForm.oldPassword = ''
    pwdForm.newPassword = ''
    pwdForm.confirmPassword = ''
    pwdFormRef.value.resetFields()
  } finally {
    pwdSaving.value = false
  }
}

onMounted(() => {
  void loadProfile()
})
</script>

<template>
  <ProPageLayout
    title="个人中心"
    subtitle="管理个人账号资料、头像上传与安全密码策略"
    :card-header="false"
  >
    <div class="vo-profile-grid">
      <ElCard shadow="never" class="vo-profile-card" :loading="loading">
        <template #header>
          <span style="font-weight: 600">账号概览与头像</span>
        </template>

        <div class="vo-avatar-panel">
          <ProUpload
            v-model="avatarModel"
            list-type="avatar"
            value-format="string"
            accept="image/jpeg,image/png,image/webp"
            :max-size="2"
            :show-tip="false"
            upload-text="上传头像"
            :request="handleAvatarUpload"
          />
          <div class="vo-avatar-caption">
            <div class="vo-avatar-name">{{ profileUser?.nickName || authStore.displayName }}</div>
            <div class="vo-avatar-tip">点击头像即可上传新照片 (JPG/PNG/WebP, 2MB 以内)</div>
          </div>
        </div>

        <ProDescriptions
          :data="profileDescData"
          :items="profileDescItems"
          :column="1"
          border
          :card="false"
        />
      </ElCard>

      <ElCard shadow="never" class="vo-profile-card">
        <ElTabs v-model="activeTab">
          <ElTabPane label="基本资料" name="basic">
            <ElForm
              ref="infoFormRef"
              :model="infoForm"
              :rules="infoRules"
              label-width="96px"
              style="max-width: 520px; padding-top: 8px"
            >
              <ElFormItem label="用户昵称" prop="nickName">
                <ElInput v-model="infoForm.nickName" maxlength="30" show-word-limit />
              </ElFormItem>

              <ElFormItem label="手机号码" prop="phonenumber">
                <ElInput v-model="infoForm.phonenumber" maxlength="11" />
              </ElFormItem>

              <ElFormItem label="电子邮箱" prop="email">
                <ElInput v-model="infoForm.email" maxlength="50" />
              </ElFormItem>

              <ElFormItem label="性别" prop="sex">
                <ElRadioGroup v-model="infoForm.sex">
                  <ElRadio
                    v-for="opt in sexOptions"
                    :key="String(opt.value)"
                    :value="String(opt.value)"
                  >
                    {{ opt.label }}
                  </ElRadio>
                </ElRadioGroup>
              </ElFormItem>

              <ElFormItem>
                <ElButton type="primary" :loading="infoSaving" @click="handleSaveInfo">
                  保存资料
                </ElButton>
              </ElFormItem>
            </ElForm>
          </ElTabPane>

          <ElTabPane label="修改密码" name="password">
            <ElForm
              ref="pwdFormRef"
              :model="pwdForm"
              :rules="pwdRules"
              label-width="96px"
              style="max-width: 520px; padding-top: 8px"
            >
              <ElFormItem label="旧密码" prop="oldPassword">
                <ElInput
                  v-model="pwdForm.oldPassword"
                  type="password"
                  show-password
                  placeholder="请输入当前密码"
                />
              </ElFormItem>

              <ElFormItem label="新密码" prop="newPassword">
                <div style="width: 100%; display: flex; flex-direction: column; gap: 8px">
                  <ElInput
                    v-model="pwdForm.newPassword"
                    type="password"
                    show-password
                    placeholder="请输入 6-20 位新密码"
                  />

                  <div class="vo-pwd-meter">
                    <div class="vo-pwd-meter-head">
                      <span>密码强度评估</span>
                      <ElTag
                        size="small"
                        :type="
                          pwdStrength.level === 'strong'
                            ? 'success'
                            : pwdStrength.level === 'medium'
                              ? 'warning'
                              : 'danger'
                        "
                      >
                        {{ pwdStrengthLabel }}
                      </ElTag>
                    </div>
                    <ElProgress
                      :percentage="pwdStrengthPercent"
                      :color="pwdStrengthColor"
                      :show-text="false"
                      :stroke-width="6"
                    />
                    <div v-if="pwdForm.newPassword && pwdStrength.missing.length > 0" class="vo-pwd-hints">
                      建议补充:
                      {{ pwdStrength.missing.map((key) => missingLabels[key] || key).join('、') }}
                    </div>
                  </div>
                </div>
              </ElFormItem>

              <ElFormItem label="确认密码" prop="confirmPassword">
                <ElInput
                  v-model="pwdForm.confirmPassword"
                  type="password"
                  show-password
                  placeholder="请再次输入新密码"
                />
              </ElFormItem>

              <ElFormItem>
                <ElButton type="primary" :loading="pwdSaving" @click="handleSavePassword">
                  更新密码
                </ElButton>
              </ElFormItem>
            </ElForm>
          </ElTabPane>
        </ElTabs>
      </ElCard>
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-profile-grid {
  display: grid;
  grid-template-columns: minmax(320px, 380px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.vo-profile-card {
  border-color: var(--vo-border);
}

.vo-avatar-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 6px 0 20px;
}

.vo-avatar-caption {
  text-align: center;
}

.vo-avatar-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-avatar-tip {
  font-size: 12px;
  color: var(--vo-ink-muted);
  margin-top: 3px;
}

.vo-pwd-meter {
  padding: 10px 12px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vo-pwd-meter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--vo-ink-secondary);
}

.vo-pwd-hints {
  font-size: 11px;
  color: var(--vo-ink-muted);
}

@media (max-width: 960px) {
  .vo-profile-grid {
    grid-template-columns: 1fr;
  }
}
</style>
