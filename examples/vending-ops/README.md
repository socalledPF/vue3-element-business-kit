# VendingOps (`examples/vending-ops`)

Standalone Vue 3 + TypeScript enterprise operations platform and command center built against the live `vending-ops-server` backend (`https://vending.382382.best/api`), consuming all 7 published `@vebk/*` npm packages:

- `@vebk/ui` (`^1.4.0`)
- `@vebk/charts` (`^1.1.0`)
- `@vebk/screen` (`^1.2.0`)
- `@vebk/screen-geo` (`^1.0.1`)
- `@vebk/screen-video` (`^1.0.1`)
- `@vebk/screen-3d` (`^1.0.0`)
- `@vebk/screen-designer` (`^1.2.0`)

## Development

```bash
cd examples/vending-ops
pnpm install
pnpm dev
```

The dev server starts on `http://localhost:5175` and proxies `/dev-api/*` to `https://vending.382382.best/api/*` over a keep-alive HTTPS agent.

## Verification

```bash
pnpm typecheck
pnpm build
pnpm test
```

## Notes

- Authentication uses real `GET /captchaImage` + `POST /login` JWT Bearer flow with dynamic RBAC routing (`GET /getInfo` + `GET /getRouters`).
- Do not commit live passwords or `.env.local` files.
