/**
 * A database transaction in progress. Use cases pass it to repositories
 * without looking inside it.
 */
export interface ITransaction {
  readonly __transaction?: never;
}
