# @vebk/ui

## 1.1.1

### Patch Changes

- Widen `BusinessFormRule.validator` parameter types in `@vebk/ui/utils` so rules returned by `createBusinessValidators()` and `create*Rule()` assign directly to Element Plus `FormItemRule` under `strictFunctionTypes`.

## 1.1.0

### Minor Changes

- Add the tree-shakeable `@vebk/ui/utils` enterprise business utility subpath (`tree`, `validators`, `file`, `finance`, `storage` / `query`) and upgrade `ProTable` summary calculations to exact `BigInt`-scaled `safeSum` arithmetic to prevent floating-point drift.
