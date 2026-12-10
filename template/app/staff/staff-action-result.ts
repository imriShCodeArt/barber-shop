export type StaffActionResult = (
  | { ok: true; message: string }
  | {
      ok: false;
      error: string;
      conflicts?: { id: string; startsAt: string; staffMemberId: string }[];
    }
) & { requestKey?: string };

export type StaffAction = (
  previous: StaffActionResult | undefined,
  form: FormData,
) => Promise<StaffActionResult>;
