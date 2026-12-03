"use client";

import {
  civilDateToString,
  formatDayLabel,
  upcomingOpenDates,
  type WeeklyWindow,
} from "@barbershop/core";
import { useEffect, useMemo, useState } from "react";
import {
  customerDetailsSchema,
  waitlistDetailsSchema,
  type BookableAddon,
  type BookableEmployee,
  type BookableService,
  type BookingConfirmation,
  type BookingRequest,
  type BookingSubmission,
  type CustomerDetails,
  type SlotChoice,
  type WaitlistDetails,
  type WaitlistResult,
} from "../schemas/booking";

type Step = "service" | "addons" | "employee" | "time" | "details" | "done";

export interface BookingController {
  step: Step;
  services: BookableService[];
  addons: BookableAddon[];
  employeesForService: BookableEmployee[];
  selectedService: BookableService | null;
  selectedAddons: BookableAddon[];
  selectedEmployee: BookableEmployee | null;
  openDates: Array<{ iso: string; label: string }>;
  date: string | null;
  slots: SlotChoice[];
  slotsStatus: "idle" | "loading" | "ready" | "error";
  slot: SlotChoice | null;
  error: string | null;
  notice: string | null;
  pending: boolean;
  confirmation: BookingConfirmation | null;
  businessName: string;
  timeZone: string;
  cancellationNote: string;
  selectService: (id: string) => void;
  toggleAddon: (id: string) => void;
  continueAddons: () => void;
  selectEmployee: (id: string) => void;
  selectDate: (date: string) => void;
  selectSlot: (slot: SlotChoice) => void;
  submit: (details: CustomerDetails, payOnline: boolean) => Promise<void>;
  joinWaitlist: (details: WaitlistDetails) => Promise<void>;
  back: () => void;
}

function windowsFor(employee: BookableEmployee): WeeklyWindow[] {
  return employee.availability.map((window, index) => ({
    id: `${employee.id}-${index}`,
    employeeId: employee.id,
    dayOfWeek: window.dayOfWeek,
    startMinute: window.startMinute,
    endMinute: window.endMinute,
  }));
}

function firstDate(employee: BookableEmployee, timeZone: string, maxAdvanceDays: number): string | null {
  const dates = upcomingOpenDates({
    timeZone,
    windows: windowsFor(employee),
    count: 1,
    maxAdvanceDays,
  });
  return dates[0] ? civilDateToString(dates[0]) : null;
}

export function useBookingWizard(input: {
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
}): BookingController {
  const hasAddons = input.addons.length > 0;
  const initialService = input.services.find((service) => service.id === input.initialServiceId) ?? null;
  const initialEmployee =
    input.employees.find(
      (employee) =>
        employee.id === input.initialEmployeeId &&
        initialService &&
        employee.serviceIds.includes(initialService.id),
    ) ?? null;

  const [step, setStep] = useState<Step>(() => {
    if (initialService && initialEmployee) return "time";
    if (initialService) return hasAddons ? "addons" : "employee";
    return "service";
  });
  const [serviceId, setServiceId] = useState<string | null>(initialService?.id ?? null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [employeeId, setEmployeeId] = useState<string | null>(initialEmployee?.id ?? null);
  const [date, setDate] = useState<string | null>(
    initialEmployee ? firstDate(initialEmployee, input.timeZone, input.maxAdvanceDays) : null,
  );
  const [slot, setSlot] = useState<SlotChoice | null>(null);
  const [slots, setSlots] = useState<SlotChoice[]>([]);
  const [slotsStatus, setSlotsStatus] = useState<BookingController["slotsStatus"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  const selectedService = input.services.find((service) => service.id === serviceId) ?? null;
  const selectedEmployee = input.employees.find((employee) => employee.id === employeeId) ?? null;
  const selectedAddons = input.addons.filter((addon) => addonIds.includes(addon.id));
  const employeesForService = input.employees.filter((employee) =>
    serviceId ? employee.serviceIds.includes(serviceId) : false,
  );
  const openDates = useMemo(() => {
    if (!selectedEmployee) return [];
    return upcomingOpenDates({
      timeZone: input.timeZone,
      windows: windowsFor(selectedEmployee),
      count: 10,
      maxAdvanceDays: input.maxAdvanceDays,
    }).map((value) => ({
      iso: civilDateToString(value),
      label: formatDayLabel(value, input.timeZone),
    }));
  }, [input.maxAdvanceDays, input.timeZone, selectedEmployee]);

  useEffect(() => {
    void input.onStart?.();
  }, [input.onStart]);

  useEffect(() => {
    if (!serviceId || !employeeId || !date) return;
    let cancelled = false;
    setSlotsStatus("loading");
    void input.getSlots({ serviceId, employeeId, date, addonIds }).then(
      (nextSlots) => {
        if (cancelled) return;
        setSlots(nextSlots);
        setSlotsStatus("ready");
      },
      () => {
        if (cancelled) return;
        setSlotsStatus("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [addonIds, date, employeeId, input.getSlots, serviceId]);

  function previous(current: Step): Step | null {
    if (current === "addons") return "service";
    if (current === "employee") return hasAddons ? "addons" : "service";
    if (current === "time") return "employee";
    if (current === "details") return "time";
    return null;
  }

  return {
    step,
    services: input.services,
    addons: input.addons,
    employeesForService,
    selectedService,
    selectedAddons,
    selectedEmployee,
    openDates,
    date,
    slots,
    slotsStatus,
    slot,
    error,
    notice,
    pending,
    confirmation,
    businessName: input.businessName,
    timeZone: input.timeZone,
    cancellationNote: input.cancellationNote,
    selectService(id) {
      setServiceId(id);
      setAddonIds([]);
      setSlot(null);
      setError(null);
      setNotice(null);
      const stillValid = input.employees.some(
        (employee) => employee.id === employeeId && employee.serviceIds.includes(id),
      );
      if (!stillValid) {
        setEmployeeId(null);
        setDate(null);
      }
      setStep(hasAddons ? "addons" : "employee");
    },
    toggleAddon(id) {
      setAddonIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
      setSlot(null);
    },
    continueAddons() {
      setError(null);
      setStep("employee");
    },
    selectEmployee(id) {
      const employee = input.employees.find((item) => item.id === id);
      setEmployeeId(id);
      setSlot(null);
      setError(null);
      setNotice(null);
      if (employee) setDate(firstDate(employee, input.timeZone, input.maxAdvanceDays));
      setStep("time");
    },
    selectDate(nextDate) {
      setDate(nextDate);
      setSlot(null);
      setError(null);
      setNotice(null);
    },
    selectSlot(nextSlot) {
      setSlot(nextSlot);
      setError(null);
      setStep("details");
    },
    async submit(details, payOnline) {
      const parsed = customerDetailsSchema.safeParse(details);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "בדקו את הטופס ונסו שוב.");
        return;
      }
      if (!serviceId || !employeeId || !slot) {
        setError("קודם בחרו שירות, ספר ושעה.");
        return;
      }
      setPending(true);
      setError(null);
      const result = await input.onSubmit({
        serviceId,
        employeeId,
        startsAt: slot.startsAt,
        addonIds,
        payOnline,
        customer: parsed.data,
      });
      setPending(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setConfirmation(result.confirmation);
      setStep("done");
    },
    async joinWaitlist(details) {
      const parsed = waitlistDetailsSchema.safeParse(details);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "בדקו את הטופס ונסו שוב.");
        return;
      }
      if (!serviceId || !employeeId) {
        setError("קודם בחרו שירות וספר.");
        return;
      }
      setPending(true);
      setError(null);
      const result = await input.onJoinWaitlist({
        serviceId,
        employeeId,
        customer: parsed.data,
      });
      setPending(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setNotice(result.message);
    },
    back() {
      const target = previous(step);
      if (target) setStep(target);
    },
  };
}
