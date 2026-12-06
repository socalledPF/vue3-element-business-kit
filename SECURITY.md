# Security Policy

## Supported Versions

Currently supported release lines receiving security fixes:

| Package | Version | Supported |
| --- | --- | --- |
| `@vebk/ui` | `1.x` | ✅ Yes |
| `@vebk/charts` | `1.x` | ✅ Yes |
| `@vebk/screen` | `1.x` | ✅ Yes |
| `0.x` pre-releases | `< 1.0.0` | ❌ No (upgrade to `1.x`) |

---

## Built-In Security Baselines

`@vebk/*` enforces the following defensive defaults across core components and utilities:

1. **Prototype Pollution Protection**: `getByPath`, `setByPath`, `deepMerge`, and `parseQuery` reject `__proto__`, `constructor`, and `prototype` keys.
2. **URL Protocol Sanitization (XSS Prevention)**: `sanitizeUrl` allows only safe relative paths, `http:`, `https:`, `blob:`, `mailto:`, `tel:`, and bitmap `data:image/*` base64 payloads, blocking `javascript:`, `vbscript:`, `data:text/html`, and SVG data URIs across `ProValueDisplay`, `ProUpload`, and `downloadByUrl`.
3. **CSV Formula Injection Defense**: `escapeCsvCell` / `buildCsvContent` / `downloadCsv` automatically prefix spreadsheet formula triggers (`=`, `+`, `-`, `@`, Tab, CR) with `'` unless explicitly opted out.
4. **Safe Filename Sanitization**: `parseContentDisposition` and `downloadBlob` strip directory traversal segments and control characters following RFC 6266.
5. **Sensitive Data Desensitization**: `ProTable`, `ProDescriptions`, and readonly `ProForm` share `desensitizeValue` for phone, ID card, email, bank card, and name masking.
6. **Supply-Chain Provenance**: Official npm releases published from GitHub Actions include npm OIDC provenance attestations (`NPM_CONFIG_PROVENANCE=true`).

---

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub issues.**

Instead, please report them privately using GitHub's private vulnerability reporting channel:

- Go to **Security → Advisories → Report a vulnerability** at:
  https://github.com/socalledPF/vue3-element-business-kit/security/advisories/new

Please include:
- Affected package name and version (e.g., `@vebk/ui@1.1.0`)
- Clear reproduction steps or minimal proof-of-concept
- Potential security impact and any suggested remediation

We aim to acknowledge reports within **72 hours** and coordinate a patched release along with credit (if desired) once resolved.
