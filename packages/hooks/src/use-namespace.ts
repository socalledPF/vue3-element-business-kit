const DEFAULT_NAMESPACE = 'vebk'
const STATE_PREFIX = 'is-'

function buildBem(
  namespace: string,
  block: string,
  blockSuffix?: string,
  element?: string,
  modifier?: string,
): string {
  let cls = `${namespace}-${block}`
  if (blockSuffix) cls += `-${blockSuffix}`
  if (element) cls += `__${element}`
  if (modifier) cls += `--${modifier}`
  return cls
}

export function useNamespace(block: string, namespace = DEFAULT_NAMESPACE) {
  const b = (blockSuffix = '') => buildBem(namespace, block, blockSuffix)
  const e = (element?: string) => (element ? buildBem(namespace, block, '', element) : '')
  const m = (modifier?: string) => (modifier ? buildBem(namespace, block, '', '', modifier) : '')
  const be = (blockSuffix?: string, element?: string) =>
    blockSuffix && element ? buildBem(namespace, block, blockSuffix, element) : ''
  const em = (element?: string, modifier?: string) =>
    element && modifier ? buildBem(namespace, block, '', element, modifier) : ''
  const bm = (blockSuffix?: string, modifier?: string) =>
    blockSuffix && modifier ? buildBem(namespace, block, blockSuffix, '', modifier) : ''
  const bem = (blockSuffix?: string, element?: string, modifier?: string) =>
    blockSuffix && element && modifier
      ? buildBem(namespace, block, blockSuffix, element, modifier)
      : ''
  const is = (name: string, state?: boolean): string =>
    name && (state === undefined || state) ? `${STATE_PREFIX}${name}` : ''

  return {
    namespace,
    b,
    e,
    m,
    be,
    em,
    bm,
    bem,
    is,
  }
}
