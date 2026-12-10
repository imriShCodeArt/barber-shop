/**
 * A signed-in browser. The browser holds a secret token in a cookie. The id
 * stored here is a hash of that token, so a copy of the database cannot be
 * used to sign in.
 */
export type Session = {
  id: string;
  accountId: string;
  expiresAt: Date;
};
