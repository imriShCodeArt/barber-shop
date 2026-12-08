export type UserIdentityId = string;

export interface IdentityPort {
  register(input: { login: string; password: string }): Promise<UserIdentityId>;
  authenticate(input: { login: string; password: string }): Promise<UserIdentityId | undefined>;
}
