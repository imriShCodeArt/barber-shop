import {
  DomainError,
  addDays,
  blocksAvailability,
  civilDateInZone,
  createId,
  weekday,
  zonedCivilTimeToUtc,
  type Addon,
  type Appointment,
  type AppointmentLog,
  type BookingEvent,
  type Business,
  type CreateAppointmentInput,
  type CreateCustomerInput,
  type Customer,
  type Employee,
  type OutboundMessage,
  type Payment,
  type Repositories,
  type Service,
  type TimeOff,
  type WaitlistEntry,
  type WeeklyWindow,
} from "@barbershop/core";
import { catalog } from "@/config/catalog";

function nextWeekday(dayOfWeek: number, from = new Date()): { year: number; month: number; day: number } {
  let date = civilDateInZone(from, catalog.business.timezone);
  while (weekday(date) !== dayOfWeek) date = addDays(date, 1);
  return date;
}

function visit(
  input: Omit<Appointment, "createdAt" | "late" | "addons" | "channel" | "bufferMinutes"> &
    Partial<Pick<Appointment, "late" | "addons" | "channel" | "bufferMinutes">>,
): Appointment {
  return {
    channel: "ONLINE",
    late: false,
    addons: [],
    bufferMinutes: catalog.business.policy.bufferMinutes,
    createdAt: new Date(),
    ...input,
  };
}

export function createMemoryRepositories(): Repositories {
  const business: Business = {
    ...catalog.business,
    policy: { ...catalog.business.policy },
  };
  const employees: Employee[] = catalog.employees.map((employee) => ({ ...employee }));
  const services: Service[] = catalog.services.map((service) => ({ ...service }));
  const addons: Addon[] = catalog.addons.map((addon) => ({ ...addon }));
  const serviceIds = new Map(catalog.employees.map((employee) => [employee.id, [...employee.serviceIds]]));
  const windows: WeeklyWindow[] = catalog.employees.flatMap((employee) =>
    catalog.hours.map((window, index) => ({
      id: `${employee.id}_hours_${index}`,
      employeeId: employee.id,
      dayOfWeek: window.dayOfWeek,
      startMinute: window.startMinute,
      endMinute: window.endMinute,
    })),
  );
  const timeOff: TimeOff[] = [];
  const customers: Customer[] = [
    {
      id: "cus_jordan",
      businessId: catalog.business.id,
      name: "יובל אליאס",
      email: "yuval@example.com",
      phone: "052-555-0199",
      notes: "אוהב פייד קצר.",
      createdAt: new Date(),
    },
    {
      id: "cus_priya",
      businessId: catalog.business.id,
      name: "נועה רם",
      email: "noa@example.com",
      phone: "054-555-0172",
      notes: null,
      createdAt: new Date(),
    },
  ];
  const openDay = nextWeekday(0);
  const yesterday = addDays(civilDateInZone(new Date(), catalog.business.timezone), -1);
  const milesStart = zonedCivilTimeToUtc(openDay, 10 * 60, catalog.business.timezone);
  const juneStart = zonedCivilTimeToUtc(openDay, 13 * 60, catalog.business.timezone);
  const pastStart = zonedCivilTimeToUtc(yesterday, 11 * 60, catalog.business.timezone);
  const buffer = catalog.business.policy.bufferMinutes;
  const appointments: Appointment[] = [
    visit({
      id: "apt_jordan",
      businessId: catalog.business.id,
      employeeId: "emp_miles",
      serviceId: "svc_haircut",
      customerId: "cus_jordan",
      startsAt: milesStart,
      endsAt: new Date(milesStart.getTime() + (45 + buffer) * 60_000),
      status: "CONFIRMED",
      priceCents: 9000,
      durationMinutes: 45,
      manageToken: "demo-jordan",
      notes: null,
    }),
    visit({
      id: "apt_priya",
      businessId: catalog.business.id,
      employeeId: "emp_june",
      serviceId: "svc_beard",
      customerId: "cus_priya",
      startsAt: juneStart,
      endsAt: new Date(juneStart.getTime() + (30 + buffer) * 60_000),
      status: "CONFIRMED",
      priceCents: 5500,
      durationMinutes: 30,
      manageToken: "demo-noa",
      notes: null,
    }),
    visit({
      id: "apt_yuval_last",
      businessId: catalog.business.id,
      employeeId: "emp_miles",
      serviceId: "svc_fade",
      customerId: "cus_jordan",
      startsAt: pastStart,
      endsAt: new Date(pastStart.getTime() + (45 + buffer) * 60_000),
      status: "COMPLETED",
      priceCents: 11000,
      durationMinutes: 45,
      manageToken: "demo-yuval-last",
      notes: null,
    }),
  ];
  const payments: Payment[] = [
    {
      id: "pay_yuval_last",
      businessId: catalog.business.id,
      appointmentId: "apt_yuval_last",
      method: "CASH",
      status: "PAID",
      amountCents: 11000,
      refundedCents: 0,
      note: null,
      createdAt: pastStart,
    },
    {
      id: "pay_jordan",
      businessId: catalog.business.id,
      appointmentId: "apt_jordan",
      method: "OTHER",
      status: "PENDING",
      amountCents: 9000,
      refundedCents: 0,
      note: "לתשלום במספרה",
      createdAt: new Date(),
    },
  ];
  const waitlist: WaitlistEntry[] = [
    {
      id: "wait_noa",
      businessId: catalog.business.id,
      customerId: "cus_priya",
      serviceId: "svc_haircut",
      employeeId: "emp_june",
      notes: "מעדיפה אחה״צ",
      status: "OPEN",
      createdAt: new Date(),
    },
  ];
  const messages: OutboundMessage[] = [];
  const bookingEvents: BookingEvent[] = [
    { id: "evt_start", businessId: catalog.business.id, kind: "STARTED", createdAt: new Date() },
    { id: "evt_confirmed", businessId: catalog.business.id, kind: "CONFIRMED", createdAt: new Date() },
  ];
  const logs: AppointmentLog[] = [];

  function conflicts(employeeId: string, startsAt: Date, endsAt: Date, excludeId?: string): boolean {
    return appointments.some(
      (appointment) =>
        appointment.id !== excludeId &&
        appointment.employeeId === employeeId &&
        blocksAvailability(appointment.status) &&
        appointment.startsAt < endsAt &&
        appointment.endsAt > startsAt,
    );
  }

  return {
    businesses: {
      async findById(id) {
        return id === business.id ? business : null;
      },
      async findBySlug(slug) {
        return slug === business.slug ? business : null;
      },
      async update(id, patch) {
        if (id !== business.id) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        if (patch.phone !== undefined) business.phone = patch.phone;
        if (patch.email !== undefined) business.email = patch.email;
        if (patch.address !== undefined) business.address = patch.address;
        if (patch.policy) business.policy = { ...patch.policy };
        return business;
      },
    },
    employees: {
      async listByBusiness(businessId, options) {
        return employees.filter(
          (employee) => employee.businessId === businessId && (options?.includeInactive || employee.active),
        );
      },
      async findById(id) {
        return employees.find((employee) => employee.id === id) ?? null;
      },
      async listServiceIds(employeeId) {
        return serviceIds.get(employeeId) ?? [];
      },
      async create(input) {
        const employee: Employee = {
          id: createId("emp"),
          businessId: input.businessId,
          userId: null,
          name: input.name,
          title: input.title,
          bio: input.bio,
          active: input.active,
        };
        employees.push(employee);
        serviceIds.set(employee.id, []);
        return employee;
      },
      async update(id, patch) {
        const employee = employees.find((item) => item.id === id);
        if (!employee) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        Object.assign(employee, patch);
        return employee;
      },
      async setServiceIds(employeeId, nextIds) {
        serviceIds.set(employeeId, [...nextIds]);
      },
    },
    services: {
      async listByBusiness(businessId, options) {
        return services.filter(
          (service) => service.businessId === businessId && (options?.includeInactive || service.active),
        );
      },
      async findById(id) {
        return services.find((service) => service.id === id) ?? null;
      },
      async create(input) {
        const service: Service = { id: createId("svc"), ...input };
        services.push(service);
        return service;
      },
      async update(id, patch) {
        const service = services.find((item) => item.id === id);
        if (!service) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        Object.assign(service, patch);
        return service;
      },
    },
    addons: {
      async listByBusiness(businessId, options) {
        return addons.filter((addon) => addon.businessId === businessId && (options?.includeInactive || addon.active));
      },
      async findById(id) {
        return addons.find((addon) => addon.id === id) ?? null;
      },
      async create(input) {
        const addon: Addon = { id: createId("add"), ...input };
        addons.push(addon);
        return addon;
      },
      async update(id, patch) {
        const addon = addons.find((item) => item.id === id);
        if (!addon) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        Object.assign(addon, patch);
        return addon;
      },
    },
    customers: {
      async listByBusiness(businessId) {
        return customers
          .filter((customer) => customer.businessId === businessId)
          .slice()
          .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
      },
      async findById(id) {
        return customers.find((customer) => customer.id === id) ?? null;
      },
      async findByEmail(businessId, email) {
        const needle = email.trim().toLowerCase();
        return (
          customers.find(
            (customer) => customer.businessId === businessId && customer.email?.toLowerCase() === needle,
          ) ?? null
        );
      },
      async findByPhone(businessId, phone) {
        const needle = phone.trim();
        return customers.find((customer) => customer.businessId === businessId && customer.phone === needle) ?? null;
      },
      async create(input: CreateCustomerInput) {
        const customer: Customer = {
          id: createId("cus"),
          businessId: input.businessId,
          name: input.name,
          email: input.email?.trim().toLowerCase() ?? null,
          phone: input.phone ?? null,
          notes: input.notes ?? null,
          createdAt: new Date(),
        };
        customers.push(customer);
        return customer;
      },
      async update(id, patch) {
        const customer = customers.find((item) => item.id === id);
        if (!customer) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        Object.assign(customer, patch);
        return customer;
      },
    },
    availability: {
      async listForEmployee(employeeId) {
        return windows
          .filter((window) => window.employeeId === employeeId)
          .slice()
          .sort((left, right) => left.dayOfWeek - right.dayOfWeek || left.startMinute - right.startMinute);
      },
      async replaceForEmployee(employeeId, nextWindows) {
        for (let index = windows.length - 1; index >= 0; index -= 1) {
          if (windows[index]?.employeeId === employeeId) windows.splice(index, 1);
        }
        nextWindows.forEach((window, index) => {
          windows.push({
            id: createId(`hours_${employeeId}_${index}`),
            employeeId,
            dayOfWeek: window.dayOfWeek,
            startMinute: window.startMinute,
            endMinute: window.endMinute,
          });
        });
        return this.listForEmployee(employeeId);
      },
    },
    timeOff: {
      async listForEmployee(employeeId) {
        return timeOff.filter((item) => item.employeeId === employeeId);
      },
      async listForEmployees(employeeIds) {
        const ids = new Set(employeeIds);
        return timeOff.filter((item) => ids.has(item.employeeId));
      },
      async findById(id) {
        return timeOff.find((item) => item.id === id) ?? null;
      },
      async create(input) {
        const item: TimeOff = {
          id: createId("off"),
          employeeId: input.employeeId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          reason: input.reason ?? null,
        };
        timeOff.push(item);
        return item;
      },
      async remove(id) {
        const index = timeOff.findIndex((item) => item.id === id);
        if (index >= 0) timeOff.splice(index, 1);
      },
    },
    appointments: {
      async listByBusiness(businessId) {
        return appointments
          .filter((appointment) => appointment.businessId === businessId)
          .slice()
          .sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime());
      },
      async listOverlapping(employeeId, from, to, options) {
        return appointments.filter(
          (appointment) =>
            appointment.id !== options?.excludeId &&
            appointment.employeeId === employeeId &&
            blocksAvailability(appointment.status) &&
            appointment.startsAt < to &&
            appointment.endsAt > from,
        );
      },
      async findById(id) {
        return appointments.find((appointment) => appointment.id === id) ?? null;
      },
      async findByManageToken(token) {
        return appointments.find((appointment) => appointment.manageToken === token) ?? null;
      },
      async create(input: CreateAppointmentInput) {
        if (conflicts(input.employeeId, input.startsAt, input.endsAt)) {
          throw new DomainError("SLOT_TAKEN", "השעה הזו נתפסה הרגע.");
        }
        const appointment: Appointment = {
          id: createId("apt"),
          businessId: input.businessId,
          employeeId: input.employeeId,
          serviceId: input.serviceId,
          customerId: input.customerId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          status: input.status ?? "CONFIRMED",
          channel: input.channel ?? "ONLINE",
          priceCents: input.priceCents ?? 0,
          durationMinutes: input.durationMinutes ?? 0,
          bufferMinutes: input.bufferMinutes ?? 0,
          manageToken: input.manageToken ?? createId("tok"),
          late: input.late ?? false,
          addons: input.addons ?? [],
          notes: input.notes ?? null,
          createdAt: new Date(),
        };
        appointments.push(appointment);
        return appointment;
      },
      async update(id, patch) {
        const appointment = appointments.find((item) => item.id === id);
        if (!appointment) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        const nextStart = patch.startsAt ?? appointment.startsAt;
        const nextEnd = patch.endsAt ?? appointment.endsAt;
        const nextEmployee = patch.employeeId ?? appointment.employeeId;
        if (
          (patch.startsAt || patch.endsAt || patch.employeeId) &&
          conflicts(nextEmployee, nextStart, nextEnd, appointment.id)
        ) {
          throw new DomainError("SLOT_TAKEN", "השעה הזו נתפסה הרגע.");
        }
        Object.assign(appointment, patch);
        return appointment;
      },
    },
    payments: {
      async listByBusiness(businessId) {
        return payments.filter((payment) => payment.businessId === businessId);
      },
      async listByAppointment(appointmentId) {
        return payments.filter((payment) => payment.appointmentId === appointmentId);
      },
      async findById(id) {
        return payments.find((payment) => payment.id === id) ?? null;
      },
      async create(input) {
        const payment: Payment = {
          id: createId("pay"),
          businessId: input.businessId,
          appointmentId: input.appointmentId,
          method: input.method,
          status: input.status,
          amountCents: input.amountCents,
          refundedCents: input.refundedCents ?? 0,
          note: input.note ?? null,
          createdAt: new Date(),
        };
        payments.push(payment);
        return payment;
      },
      async update(id, patch) {
        const payment = payments.find((item) => item.id === id);
        if (!payment) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        Object.assign(payment, patch);
        return payment;
      },
    },
    waitlist: {
      async listByBusiness(businessId) {
        return waitlist.filter((entry) => entry.businessId === businessId);
      },
      async findById(id) {
        return waitlist.find((entry) => entry.id === id) ?? null;
      },
      async create(input) {
        const entry: WaitlistEntry = {
          id: createId("wait"),
          businessId: input.businessId,
          customerId: input.customerId,
          serviceId: input.serviceId,
          employeeId: input.employeeId ?? null,
          notes: input.notes ?? null,
          status: input.status ?? "OPEN",
          createdAt: new Date(),
        };
        waitlist.push(entry);
        return entry;
      },
      async update(id, patch) {
        const entry = waitlist.find((item) => item.id === id);
        if (!entry) throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
        entry.status = patch.status;
        return entry;
      },
    },
    messages: {
      async listByBusiness(businessId) {
        return messages.filter((message) => message.businessId === businessId);
      },
      async listByAppointment(appointmentId) {
        return messages.filter((message) => message.appointmentId === appointmentId);
      },
      async create(input) {
        const message: OutboundMessage = { id: createId("msg"), createdAt: new Date(), ...input };
        messages.push(message);
        return message;
      },
    },
    bookingEvents: {
      async listByBusiness(businessId) {
        return bookingEvents.filter((event) => event.businessId === businessId);
      },
      async create(input) {
        const event: BookingEvent = { id: createId("evt"), createdAt: new Date(), ...input };
        bookingEvents.push(event);
        return event;
      },
    },
    logs: {
      async listByBusiness(businessId) {
        return logs.filter((log) => log.businessId === businessId);
      },
      async create(input) {
        const log: AppointmentLog = { id: createId("log"), createdAt: new Date(), ...input };
        logs.push(log);
        return log;
      },
    },
  };
}

const globalForStore = globalThis as typeof globalThis & {
  shopRepositoriesV3?: Repositories;
};

export function getMemoryRepositories(): Repositories {
  globalForStore.shopRepositoriesV3 ??= createMemoryRepositories();
  return globalForStore.shopRepositoriesV3;
}
