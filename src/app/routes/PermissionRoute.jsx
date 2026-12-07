import React from 'react';
import { usePermissions } from '../../hooks/usePermissions';
import { PermissionDenied } from '../../components/feedback/States';

export function PermissionRoute({ permission, moduleName, children }) {
  const { can } = usePermissions();
  if (!can(permission)) {
    return <PermissionDenied moduleName={moduleName} />;
  }
  return children;
}
