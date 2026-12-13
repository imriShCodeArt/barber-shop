export interface ISignInAttemptsService {
  /** Reserves a check against the normalized email's limit, before hashing. */
  reserve(email: string): Promise<boolean>;
  clear(email: string): Promise<void>;
}
