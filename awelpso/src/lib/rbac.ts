export const ROLES = ['Admin', 'Program Studi', 'Dosen Wali', 'Mahasiswa'] as const;
export type UserRole = (typeof ROLES)[number];

export type Permission =
  | 'dashboard:view'
  | 'students:read'
  | 'students:import'
  | 'students:assign_dosen'
  | 'students:delete'
  | 'predictions:create'
  | 'predictions:history'
  | 'interventions:write'
  | 'dataset:read'
  | 'dataset:write'
  | 'model:manage'
  | 'ref:read'
  | 'ref:write_clinical'
  | 'ref:write_system'
  | 'users:manage'
  | 'users:read_dosen'
  | 'audit:read';

const ALL_PERMISSIONS: Permission[] = [
  'dashboard:view',
  'students:read',
  'students:import',
  'students:assign_dosen',
  'students:delete',
  'predictions:create',
  'predictions:history',
  'interventions:write',
  'dataset:read',
  'dataset:write',
  'model:manage',
  'ref:read',
  'ref:write_clinical',
  'ref:write_system',
  'users:manage',
  'users:read_dosen',
  'audit:read',
];

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  Admin: new Set(ALL_PERMISSIONS),
  'Program Studi': new Set<Permission>([
    'dashboard:view',
    'students:read',
    'students:import',
    'students:assign_dosen',
    'predictions:create',
    'predictions:history',
    'interventions:write',
    'dataset:read',
    'ref:read',
    'ref:write_clinical',
    'users:read_dosen',
  ]),
  'Dosen Wali': new Set<Permission>([
    'dashboard:view',
    'students:read',
    'predictions:create',
    'predictions:history',
    'interventions:write',
    'ref:read',
  ]),
  Mahasiswa: new Set<Permission>([
    'students:read',
    'ref:read',
  ]),
};

export const ROLE_PATHS: Record<UserRole, readonly string[]> = {
  Admin: [
    '/',
    '/student-management',
    '/datasheet',
    '/student-prediction-form',
    '/prediction-history',
    '/prediction-result',
    '/student-detail',
    '/model-management',
    '/user-management',
    '/reference-data',
    '/audit-log',
  ],
  'Program Studi': [
    '/',
    '/student-management',
    '/datasheet',
    '/student-prediction-form',
    '/prediction-history',
    '/prediction-result',
    '/student-detail',
    '/reference-data',
  ],
  'Dosen Wali': [
    '/',
    '/student-management',
    '/student-prediction-form',
    '/prediction-history',
    '/prediction-result',
    '/student-detail',
  ],
  Mahasiswa: ['/student-detail', '/prediction-result'],
};

export function isValidRole(role: unknown): role is UserRole {
  return typeof role === 'string' && (ROLES as readonly string[]).includes(role);
}

export function hasPermission(role: string | null | undefined, permission: Permission): boolean {
  if (!isValidRole(role)) return false;
  return ROLE_PERMISSIONS[role].has(permission);
}

export function canAccessPath(role: string | null | undefined, pathname: string): boolean {
  if (!isValidRole(role)) return false;
  const list = ROLE_PATHS[role];
  return list.some(p => (p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(p + '/')));
}
