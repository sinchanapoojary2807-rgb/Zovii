import { useAuthContext } from '../app/providers/AuthProvider';

export function usePermissions() {
  const { roles, permissions, can, isAuthorizedAdmin } = useAuthContext();
  return { roles, permissions, can, isAuthorizedAdmin };
}
