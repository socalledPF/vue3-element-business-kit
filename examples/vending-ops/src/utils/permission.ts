export const ALL_PERMISSION = '*:*:*'
export const SUPER_ADMIN_ROLE = 'admin'

export function hasPermission(
  userPermissions: readonly string[],
  required?: string | readonly string[] | null,
  mode: 'some' | 'every' = 'some',
): boolean {
  if (!required || (Array.isArray(required) && required.length === 0)) {
    return true
  }
  if (!userPermissions || userPermissions.length === 0) {
    return false
  }
  if (userPermissions.includes(ALL_PERMISSION)) {
    return true
  }
  const codes = Array.isArray(required) ? required : [required]
  const validCodes = codes.filter((c): c is string => typeof c === 'string' && c.length > 0)
  if (validCodes.length === 0) return true
  if (mode === 'every') {
    return validCodes.every((code) => userPermissions.includes(code))
  }
  return validCodes.some((code) => userPermissions.includes(code))
}

export function hasRole(
  userRoles: readonly string[],
  required?: string | readonly string[] | null,
  mode: 'some' | 'every' = 'some',
): boolean {
  if (!required || (Array.isArray(required) && required.length === 0)) {
    return true
  }
  if (!userRoles || userRoles.length === 0) {
    return false
  }
  if (userRoles.includes(SUPER_ADMIN_ROLE)) {
    return true
  }
  const targets = Array.isArray(required) ? required : [required]
  const validTargets = targets.filter((r): r is string => typeof r === 'string' && r.length > 0)
  if (validTargets.length === 0) return true
  if (mode === 'every') {
    return validTargets.every((role) => userRoles.includes(role))
  }
  return validTargets.some((role) => userRoles.includes(role))
}
