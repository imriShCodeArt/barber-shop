"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { BookingProvider, useBooking } from "../providers/booking-provider";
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
import { AddonStep } from "./AddonStep";
import { Confirmation } from "./Confirmation";
import { DetailsStep } from "./DetailsStep";
import { EmployeeStep } from "./EmployeeStep";
import { ScheduleStep } from "./ScheduleStep";
import { ServiceStep } from "./ServiceStep";

const titles = {
  service: "בחרו שירות",
  addons: "תוספות",
  employee: "בחרו ספר",
  time: "בחרו שעה",
  details: "הפרטים שלכם",
  done: "התור נקבע",
} as const;

function BookingFrame() {
  const booking = useBooking();
  const steps: Record<typeof booking.step, ReactNode> = {
    service: <ServiceStep />,
    addons: <AddonStep />,
    employee: <EmployeeStep />,
    time: <ScheduleStep />,
    details: <DetailsStep />,
    done: <Confirmation />,
  };

  return (
    <Box sx={{ maxWidth: 760, mx: "auto" }}>
      <Typography variant="overline" color="primary">
        {booking.businessName}
      </Typography>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.5rem" }, mt: 1, mb: 3 }}>
        {titles[booking.step]}
      </Typography>
      <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", p: { xs: 2, md: 3 } }}>
        {steps[booking.step]}
        {booking.error ? (
          <Typography color="error" sx={{ mt: 2 }}>
            {booking.error}
          </Typography>
        ) : null}
        {booking.notice ? (
          <Typography color="primary" sx={{ mt: 2 }}>
            {booking.notice}
          </Typography>
        ) : null}
        {booking.step !== "service" && booking.step !== "done" ? (
          <Stack direction="row" sx={{ mt: 3 }}>
            <Button onClick={booking.back} color="inherit">
              חזרה
            </Button>
          </Stack>
        ) : null}
      </Box>
    </Box>
  );
}

export function BookingWizard(props: {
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
}) {
  return (
    <BookingProvider {...props}>
      <BookingFrame />
    </BookingProvider>
  );
}
