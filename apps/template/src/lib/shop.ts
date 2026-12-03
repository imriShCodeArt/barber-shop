import type {
  Addon,
  Appointment,
  AppointmentLog,
  BookingEvent,
  Business,
  Customer,
  Employee,
  OutboundMessage,
  Payment,
  Service,
  TimeOff,
  WaitlistEntry,
  WeeklyWindow,
} from "@barbershop/core";
import { businessProfile } from "@/config/business";
import { getShopRepositories } from "./repositories";

export interface ShopSnapshot {
  business: Business;
  services: Service[];
  addons: Addon[];
  employees: Employee[];
  customers: Customer[];
  appointments: Appointment[];
  payments: Payment[];
  waitlist: WaitlistEntry[];
  timeOff: TimeOff[];
  messages: OutboundMessage[];
  events: BookingEvent[];
  logs: AppointmentLog[];
  serviceIds: Map<string, string[]>;
  availability: Map<string, WeeklyWindow[]>;
}

export async function loadShop(options?: { includeInactive?: boolean }): Promise<ShopSnapshot> {
  const repos = getShopRepositories();
  const business = await repos.businesses.findById(businessProfile.id);
  if (!business) throw new Error("The template shop is not available.");

  const [services, addons, employees, customers, appointments, payments, waitlist, messages, events, logs] =
    await Promise.all([
      repos.services.listByBusiness(business.id, options),
      repos.addons.listByBusiness(business.id, options),
      repos.employees.listByBusiness(business.id, options),
      repos.customers.listByBusiness(business.id),
      repos.appointments.listByBusiness(business.id),
      repos.payments.listByBusiness(business.id),
      repos.waitlist.listByBusiness(business.id),
      repos.messages.listByBusiness(business.id),
      repos.bookingEvents.listByBusiness(business.id),
      repos.logs.listByBusiness(business.id),
    ]);

  const pairs = await Promise.all(
    employees.map(async (employee) => {
      const [serviceIds, windows] = await Promise.all([
        repos.employees.listServiceIds(employee.id),
        repos.availability.listForEmployee(employee.id),
      ]);
      return [employee.id, serviceIds, windows] as const;
    }),
  );
  const timeOff = await repos.timeOff.listForEmployees(employees.map((employee) => employee.id));

  return {
    business,
    services,
    addons,
    employees,
    customers,
    appointments,
    payments,
    waitlist,
    timeOff,
    messages,
    events,
    logs,
    serviceIds: new Map(pairs.map(([id, serviceIds]) => [id, serviceIds])),
    availability: new Map(pairs.map(([id, , windows]) => [id, windows])),
  };
}
