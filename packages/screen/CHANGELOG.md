# @vebk/screen

## 1.0.1

### Patch Changes

- Fix `.vebk-screen-container__stage` `flex: 1` overriding the inline `designHeight` before `transform: scale()` in `fit`, `stretch`, and `scroll-y` scale modes (keep `flex: 1` strictly scoped to `responsive` mode).
