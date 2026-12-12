# `@vebk/create`

Interactive zero-dependency CLI scaffolder for Vue 3 + Element Plus + `@vebk/ui` enterprise admin and big-screen applications.

## Quick Start

```bash
pnpm create @vebk my-admin
# or
npm create @vebk my-admin
# or
npx @vebk/create my-admin
```

## Non-Interactive / CI Usage

```bash
# Full enterprise preset (RBAC + @vebk/charts + @vebk/screen + i18n)
pnpm create @vebk my-admin --yes

# Minimal CRUD template (@vebk/ui + @vebk/ui/utils only)
pnpm create @vebk my-crud --minimal --yes

# Custom modules & brand theme preset
pnpm create @vebk my-ops --charts --no-screen --rbac --theme emerald --yes
```

## CLI Options

| Flag | Description |
| :--- | :--- |
| `-y, --yes` | Skip interactive prompts and use defaults |
| `-f, --force` | Allow writing into a non-empty target directory |
| `--minimal` | Generate minimal `@vebk/ui` CRUD template |
| `--rbac / --no-rbac` | Toggle RBAC role matrix & `v-permission` support |
| `--charts / --no-charts` | Toggle `@vebk/charts` + ECharts dashboard |
| `--screen / --no-screen` | Toggle `@vebk/screen` 1920x1080 big-screen cockpit |
| `--i18n / --no-i18n` | Toggle `zh-CN` / `en-US` runtime locale switcher |
| `--theme <preset>` | Brand preset: `enterprise-indigo`, `default`, `emerald`, `amber`, `crimson` |
| `--pm <manager>` | Package manager hint: `pnpm`, `npm`, `yarn` |
