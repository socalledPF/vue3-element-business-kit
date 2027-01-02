import { describe, expect, it } from 'vitest'
import { ALL_PERMISSION, SUPER_ADMIN_ROLE, hasPermission, hasRole } from '@/utils/permission'

describe('permission utilities', () => {
  describe('hasPermission', () => {
    it('grants access when required permission is empty or omitted', () => {
      expect(hasPermission([], undefined)).toBe(true)
      expect(hasPermission([], null)).toBe(true)
      expect(hasPermission([], '')).toBe(true)
      expect(hasPermission([], [])).toBe(true)
      expect(hasPermission(['vending:cabinet:list'], ['', ''])).toBe(true)
    })

    it('denies access when user has no permissions and a permission is required', () => {
      expect(hasPermission([], 'vending:cabinet:list')).toBe(false)
      expect(hasPermission([], ['vending:cabinet:list', 'vending:photo:list'], 'some')).toBe(false)
      expect(hasPermission([], ['vending:cabinet:list'], 'every')).toBe(false)
    })

    it('grants all permissions when user holds wildcard *:*:*', () => {
      const adminPerms = [ALL_PERMISSION]
      expect(hasPermission(adminPerms, 'vending:cabinet:remove')).toBe(true)
      expect(
        hasPermission(adminPerms, ['system:user:edit', 'monitor:server:list'], 'some'),
      ).toBe(true)
      expect(
        hasPermission(adminPerms, ['vending:cabinet:add', 'system:role:remove'], 'every'),
      ).toBe(true)
    })

    it('supports exact matching without accidental prefix matching', () => {
      const perms = ['vending:cabinet:list', 'vending:photo:review']
      expect(hasPermission(perms, 'vending:cabinet:list')).toBe(true)
      expect(hasPermission(perms, 'vending:cabinet')).toBe(false)
      expect(hasPermission(perms, 'vending:cabinet:list:all')).toBe(false)
      expect(hasPermission(perms, 'vending:cabinet:add')).toBe(false)
    })

    it('handles any (some) vs all (every) matching modes', () => {
      const perms = ['vending:cabinet:list', 'vending:photo:list']
      expect(
        hasPermission(perms, ['vending:cabinet:list', 'vending:cabinet:remove'], 'some'),
      ).toBe(true)
      expect(
        hasPermission(perms, ['vending:cabinet:edit', 'vending:cabinet:remove'], 'some'),
      ).toBe(false)
      expect(hasPermission(perms, ['vending:cabinet:list', 'vending:photo:list'], 'every')).toBe(
        true,
      )
      expect(
        hasPermission(perms, ['vending:cabinet:list', 'vending:cabinet:remove'], 'every'),
      ).toBe(false)
    })

    it('enforces restricted operator (ry) permission boundaries', () => {
      const ryPerms = [
        'vending:cabinet:list',
        'vending:cabinet:query',
        'vending:photo:list',
        'vending:photo:query',
        'vending:photo:review',
      ]

      expect(hasPermission(ryPerms, 'vending:cabinet:list')).toBe(true)
      expect(hasPermission(ryPerms, 'vending:photo:review')).toBe(true)
      expect(hasPermission(ryPerms, ['vending:photo:list', 'vending:photo:review'], 'every')).toBe(
        true,
      )

      expect(hasPermission(ryPerms, 'vending:cabinet:add')).toBe(false)
      expect(hasPermission(ryPerms, 'vending:cabinet:remove')).toBe(false)
      expect(hasPermission(ryPerms, 'vending:inspector:list')).toBe(false)
      expect(hasPermission(ryPerms, 'vending:recognition:edit')).toBe(false)
      expect(hasPermission(ryPerms, 'system:user:list')).toBe(false)
      expect(hasPermission(ryPerms, 'monitor:server:list')).toBe(false)
    })
  })

  describe('hasRole', () => {
    it('grants access when no role is required', () => {
      expect(hasRole([], undefined)).toBe(true)
      expect(hasRole([], null)).toBe(true)
      expect(hasRole([], '')).toBe(true)
      expect(hasRole([], [])).toBe(true)
    })

    it('denies access when user has no roles', () => {
      expect(hasRole([], 'common')).toBe(false)
      expect(hasRole([], ['common', 'ops'], 'some')).toBe(false)
    })

    it('always grants access to super admin role', () => {
      expect(hasRole([SUPER_ADMIN_ROLE], 'common')).toBe(true)
      expect(hasRole([SUPER_ADMIN_ROLE], ['common', 'auditor'], 'every')).toBe(true)
    })

    it('matches exact roles with some (any) and every (all) modes', () => {
      const roles = ['common', 'reviewer']
      expect(hasRole(roles, 'common')).toBe(true)
      expect(hasRole(roles, 'comm')).toBe(false)
      expect(hasRole(roles, ['reviewer', 'auditor'], 'some')).toBe(true)
      expect(hasRole(roles, ['auditor', 'ops'], 'some')).toBe(false)
      expect(hasRole(roles, ['common', 'reviewer'], 'every')).toBe(true)
      expect(hasRole(roles, ['common', 'auditor'], 'every')).toBe(false)
    })
  })
})
