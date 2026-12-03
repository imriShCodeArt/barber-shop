export const roles = ["OWNER", "ADMIN", "STAFF"] as const;

export type Role = (typeof roles)[number];

export const permissionGrants = {
  "appointments:read": ["OWNER", "ADMIN", "STAFF"],
  "appointments:write": ["OWNER", "ADMIN", "STAFF"],
  "customers:read": ["OWNER", "ADMIN", "STAFF"],
  "customers:write": ["OWNER", "ADMIN", "STAFF"],
  "payments:refund": ["OWNER", "ADMIN"],
  "employees:write": ["OWNER", "ADMIN"],
  "services:write": ["OWNER", "ADMIN"],
  "settings:write": ["OWNER"],
  "analytics:read": ["OWNER", "ADMIN"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissionGrants;

export interface Session {
  userId: string;
  businessId: string;
  email: string;
  name: string;
  role: Role;
}

export function hasPermission(role: Role, permission: Permission): boolean {
  const grants: readonly Role[] = permissionGrants[permission];
  return grants.includes(role);
}
