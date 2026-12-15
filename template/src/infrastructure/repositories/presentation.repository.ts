import { eq } from 'drizzle-orm';

import type { Database } from '@/drizzle';
import { presentation } from '@/drizzle/schema';
import type { IPresentationRepository } from '@/src/application/repositories/presentation.repository.interface';
import {
  isUiTemplateId,
  type PresentationRecord,
  type UiTemplateId,
} from '@/src/entities/models/presentation';

export class PresentationRepository implements IPresentationRepository {
  constructor(private readonly db: Database) {}

  async get(): Promise<PresentationRecord> {
    const [row] = await this.db
      .select()
      .from(presentation)
      .where(eq(presentation.id, 1));
    if (!row?.template) {
      return {
        template: null,
        chooseOnNextSignIn: row?.chooseOnNextSignIn ?? false,
      };
    }
    if (!isUiTemplateId(row.template)) {
      throw new Error('Stored presentation is not a known layout.');
    }
    return {
      template: row.template,
      chooseOnNextSignIn: row.chooseOnNextSignIn,
    };
  }

  async select(template: UiTemplateId): Promise<void> {
    await this.db
      .insert(presentation)
      .values({ id: 1, template, chooseOnNextSignIn: false })
      .onConflictDoUpdate({
        target: presentation.id,
        set: { template, chooseOnNextSignIn: false },
      });
  }

  async markChooseOnNextSignIn(): Promise<void> {
    await this.db
      .insert(presentation)
      .values({ id: 1, chooseOnNextSignIn: true })
      .onConflictDoUpdate({
        target: presentation.id,
        set: { chooseOnNextSignIn: true },
      });
  }
}
