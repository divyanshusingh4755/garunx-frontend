import { useContext } from 'react';
import { PermissionContext } from '../context/permissionContext';
export function usePermission() {
  const context = useContext(PermissionContext);
  if (!context) throw new Error('usePermission requires PermissionProvider');
  return context;
}
