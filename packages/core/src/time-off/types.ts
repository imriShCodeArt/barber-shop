export interface TimeOff {
  id: string;
  employeeId: string;
  startsAt: Date;
  endsAt: Date;
  reason: string | null;
}

export interface CreateTimeOffInput {
  employeeId: string;
  startsAt: Date;
  endsAt: Date;
  reason?: string | null;
}
