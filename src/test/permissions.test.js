import { describe, expect, it } from 'vitest';
import { checkPermission, hasRole, PERMISSIONS, ROLES } from '../lib/permissions';

describe('RBAC permissions helper', () => {
  it('grants SUPER_ADMIN access to every permission', () => {
    expect(checkPermission([ROLES.SUPER_ADMIN], [], PERMISSIONS.ROLES_MANAGE)).toBe(true);
    expect(checkPermission([ROLES.SUPER_ADMIN], [], PERMISSIONS.TAXES_MANAGE)).toBe(true);
  });

  it('restricts PRODUCT_MANAGER from orders.cancel and roles.manage', () => {
    const pmPerms = [PERMISSIONS.DASHBOARD_READ, PERMISSIONS.PRODUCTS_READ, PERMISSIONS.PRODUCTS_CREATE];
    expect(checkPermission([ROLES.PRODUCT_MANAGER], pmPerms, PERMISSIONS.PRODUCTS_CREATE)).toBe(true);
    expect(checkPermission([ROLES.PRODUCT_MANAGER], pmPerms, PERMISSIONS.ORDERS_CANCEL)).toBe(false);
    expect(checkPermission([ROLES.PRODUCT_MANAGER], pmPerms, PERMISSIONS.ROLES_MANAGE)).toBe(false);
  });

  it('supports array ANY-of permission checks', () => {
    expect(
      checkPermission([ROLES.ORDER_MANAGER], [PERMISSIONS.ORDERS_READ], [PERMISSIONS.ORDERS_READ, PERMISSIONS.ORDERS_UPDATE])
    ).toBe(true);
    expect(
      checkPermission([ROLES.SUPPORT], [PERMISSIONS.CUSTOMERS_READ], [PERMISSIONS.STAFF_MANAGE, PERMISSIONS.ROLES_MANAGE])
    ).toBe(false);
  });

  it('checks role membership accurately', () => {
    expect(hasRole([ROLES.MANAGER], ROLES.MANAGER)).toBe(true);
    expect(hasRole([ROLES.SUPPORT], ROLES.SUPER_ADMIN)).toBe(false);
  });
});
