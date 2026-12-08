export type UserIdentityId = string;

export interface IdentityPort {
  register(input: { login: string; password: string }): Promise<UserIdentityId>;
  authenticate(input: { login: string; password: string }): Promise<UserIdentityId | undefined>;
  exists(userIdentityId: string): Promise<boolean>;
  openSession(userIdentityId: string): Promise<string>;
  signOut(sessionId: string): Promise<void>;
  resolveSession(sessionId: string): Promise<UserIdentityId | undefined>;
  beginAccountRecovery(input: { login: string; now: Date; expiresAt: Date }): Promise<string | undefined>;
  completeAccountRecovery(input: { login: string; secret: string; newPassword: string; now: Date }): Promise<boolean>;
}
