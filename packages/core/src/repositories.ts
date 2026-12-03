import type { AddonRepository } from "./addons/repository";
import type { AppointmentLogRepository, BookingEventRepository } from "./events/repository";
import type { AppointmentRepository } from "./appointments/repository";
import type { AvailabilityRepository } from "./availability/repository";
import type { BusinessRepository } from "./businesses/repository";
import type { CustomerRepository } from "./customers/repository";
import type { EmployeeRepository } from "./employees/repository";
import type { MessageRepository } from "./messages/repository";
import type { PaymentRepository } from "./payments/repository";
import type { ServiceRepository } from "./services/repository";
import type { TimeOffRepository } from "./time-off/repository";
import type { WaitlistRepository } from "./waitlist/repository";

export interface Repositories {
  businesses: BusinessRepository;
  employees: EmployeeRepository;
  services: ServiceRepository;
  addons: AddonRepository;
  customers: CustomerRepository;
  availability: AvailabilityRepository;
  timeOff: TimeOffRepository;
  appointments: AppointmentRepository;
  payments: PaymentRepository;
  waitlist: WaitlistRepository;
  messages: MessageRepository;
  bookingEvents: BookingEventRepository;
  logs: AppointmentLogRepository;
}
