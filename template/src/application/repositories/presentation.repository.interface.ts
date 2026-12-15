import type {
  PresentationRecord,
  UiTemplateId,
} from '@/src/entities/models/presentation';

export interface IPresentationRepository {
  /** The saved layout. Missing storage means the original pages. */
  get(): Promise<PresentationRecord>;
  /** Saves the layout and clears the first-sign-in prompt. */
  select(template: UiTemplateId): Promise<void>;
  /** Asks the owner to choose a layout the next time they sign in. */
  markChooseOnNextSignIn(): Promise<void>;
}
