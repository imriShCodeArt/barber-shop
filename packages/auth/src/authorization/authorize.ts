import { hasPermission, type Permission, type Session } from "../permissions/permissions";

export class AuthorizationError extends Error {
  readonly permission: Permission;

  constructor(permission: Permission) {
    super(`Missing permission: ${permission}`);
    this.name = "AuthorizationError";
    this.permission = permission;
  }
}

export function assertPermission(session: Session, permission: Permission): void {
  if (!hasPermission(session.role, permission)) {
    throw new AuthorizationError(permission);
  }
}
