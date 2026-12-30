# 企业私有源发布与版本流指南

`@vebk/ui` 内置 **Changesets** 与 `.github/workflows/release.yml` 自动化发版流水线，支持无缝发布至公司内部 **Verdaccio**、**GitLab Package Registry** 或 **Nexus** 私有 npm 源。

## 1. 配置业务仓库 `.npmrc`

在消费侧业务项目根目录添加 `.npmrc`，将 `@vebk` 作用域定向至企业私有源：

```ini
@vebk:registry=https://npm.internal.company.com/
//npm.internal.company.com/:_authToken=${VEBK_NPM_TOKEN}
```

## 2. 日常变更与发版工作流

1. 功能或修复开发完成后，在 PR 提交前记录变更集：
   ```bash
   pnpm changeset
   ```
   选择需要发布的包（`@vebk/ui` / `@vebk/charts` / `@vebk/screen`）及语义化版本级别（`patch` / `minor` / `major`）并填写面向业务线的升级说明。
2. PR 合并至 `main` 后，`.github/workflows/release.yml` 自动检测 `.changeset/*.md` 并创建/更新 `chore(release): version packages` 发版 PR（自动递增版本号并更新 `CHANGELOG.md`）。
3. 评审合并该 Release PR 后，CI 自动执行 `pnpm typecheck`、`pnpm lint`、`pnpm test`、`pnpm build` 并通过 `pnpm changeset publish` 推送变更包：
   - **官方公网 npm（默认）**：未配置 `NPM_REGISTRY_URL` 时自动启用 **npm Trusted Publishing（OIDC 免密钥发布 + Provenance 签名）**，无需维护长期 `NPM_TOKEN`（只需在 npmjs.com 为对应包绑定 GitHub Actions Trusted Publisher：`release.yml`）。
   - **企业私有源（自定义）**：在仓库 **Variables** 中配置 `NPM_REGISTRY_URL`（如 `https://npm.internal.company.com/`），并在 **Secrets** 中配置 `NPM_TOKEN` 即可自动切换为私有源 Token 认证模式。

## 3. 本地手动应急发版（可选）

```bash
pnpm typecheck && pnpm lint && pnpm lint:style && pnpm test:coverage && pnpm build
pnpm changeset publish
```

## 4. 升级与兼容性守则

- **锁定 Minor / Patch 范围**：建议业务线使用 `"@vebk/ui": "^1.0.0"`（以及按需 `"@vebk/charts": "^1.0.0"`、`"@vebk/screen": "^1.0.0"`），并在发版群同步 `CHANGELOG.md` 摘要。
- **零破坏升级**：任何废弃 Props 均会在控制台输出 `@deprecated` 提示并保留至少 2 个 Minor 过渡窗口。
