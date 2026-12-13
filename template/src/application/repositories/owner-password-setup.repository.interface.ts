export interface IOwnerPasswordSetupRepository {
  /** Claim the link and set the password atomically; false if the link is invalid. */
  claim(token: string, hashPassword: () => Promise<string>): Promise<boolean>;
}
