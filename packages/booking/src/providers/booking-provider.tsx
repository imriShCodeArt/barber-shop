"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useBookingWizard, type BookingController } from "../hooks/use-booking-wizard";
import type {
  BookableAddon,
  BookableEmployee,
  BookableService,
  BookingRequest,
  BookingSubmission,
  SlotChoice,
  WaitlistDetails,
  WaitlistResult,
} from "../schemas/booking";

const BookingContext = createContext<BookingController | null>(null);

export function BookingProvider({
  children,
  ...input
}: {
  businessName: string;
  timeZone: string;
  services: BookableService[];
  addons: BookableAddon[];
  employees: BookableEmployee[];
  maxAdvanceDays: number;
  cancellationNote: string;
  initialServiceId?: string;
  initialEmployeeId?: string;
  getSlots: (input: {
    serviceId: string;
    employeeId: string;
    date: string;
    addonIds: string[];
  }) => Promise<SlotChoice[]>;
  onSubmit: (input: BookingRequest) => Promise<BookingSubmission>;
  onJoinWaitlist: (input: {
    serviceId: string;
    employeeId: string;
    customer: WaitlistDetails;
  }) => Promise<WaitlistResult>;
  onStart?: () => Promise<void>;
  children: ReactNode;
}) {
  const value = useBookingWizard(input);
  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingController {
  const value = useContext(BookingContext);
  if (!value) {
    throw new Error("useBooking must be used within BookingProvider.");
  }
  return value;
}
