/** A sign-in identity. */
export type Account = {
  id: string;
  /** Stored in lower case. */
  email: string;
  passwordHash: string;
  createdAt: Date;
};
