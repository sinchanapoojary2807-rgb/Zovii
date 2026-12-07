export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  MANAGER: 'MANAGER',
  PRODUCT_MANAGER: 'PRODUCT_MANAGER',
  ORDER_MANAGER: 'ORDER_MANAGER',
  SUPPORT: 'SUPPORT',
};

export const PERMISSIONS = {
  DASHBOARD_READ: 'dashboard.read',
  PRODUCTS_READ: 'products.read',
  PRODUCTS_CREATE: 'products.create',
  PRODUCTS_UPDATE: 'products.update',
  PRODUCTS_ARCHIVE: 'products.archive',
  BRANDS_MANAGE: 'brands.manage',
  CATEGORIES_MANAGE: 'categories.manage',
  INVENTORY_READ: 'inventory.read',
  INVENTORY_ADJUST: 'inventory.adjust',
  SUPPLIERS_MANAGE: 'suppliers.manage',
  CUSTOMERS_READ: 'customers.read',
  CUSTOMERS_UPDATE: 'customers.update',
  ORDERS_READ: 'orders.read',
  ORDERS_UPDATE: 'orders.update',
  ORDERS_CANCEL: 'orders.cancel',
  PAYMENTS_READ: 'payments.read',
  PAYMENTS_REFUND: 'payments.refund',
  PAYMENTS_MANAGE: 'payments.manage',
  COUPONS_MANAGE: 'coupons.manage',
  PROMOTIONS_MANAGE: 'promotions.manage',
  TAXES_READ: 'taxes.read',
  TAXES_MANAGE: 'taxes.manage',
  INVOICES_READ: 'invoices.read',
  SHIPPING_MANAGE: 'shipping.manage',
  BANNERS_MANAGE: 'banners.manage',
  SETTINGS_READ: 'settings.read',
  SETTINGS_MANAGE: 'settings.manage',
  STAFF_READ: 'staff.read',
  STAFF_MANAGE: 'staff.manage',
  ROLES_MANAGE: 'roles.manage',
  ACTIVITY_LOGS_READ: 'activity_logs.read',
  NOTIFICATIONS_MANAGE: 'notifications.manage',
};

export function hasRole(userRoles = [], roleCode) {
  return userRoles.includes(roleCode);
}

export function checkPermission(userRoles = [], userPermissions = [], required) {
  if (userRoles.includes(ROLES.SUPER_ADMIN)) return true;
  if (!required) return true;
  if (Array.isArray(required)) {
    return required.some((perm) => userPermissions.includes(perm));
  }
  return userPermissions.includes(required);
}
