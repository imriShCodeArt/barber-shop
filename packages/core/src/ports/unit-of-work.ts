/**
 * One transactional scope for a committing use case.
 * Commit all writes or reject all of them.
 */
export interface UnitOfWork {
  execute<T>(work: () => Promise<T>): Promise<T>;
}
