import {
  ActionButton,
  AppShell,
  AppointmentDetails,
  BookingForm,
  DatePicker,
  FormField,
  PageHeader,
  Panel,
  ServicePicker,
  StaffPicker,
  StaffSchedule,
  TextInput,
  TimeSlotPicker,
  type ServicePickerProps,
  type TimeSlotState,
} from '@clearweb/rails-ui';
import '@clearweb/rails-ui/styles.css';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function ServiceSelect({
  options,
  value,
  onChange,
  messages,
}: ServicePickerProps) {
  return (
    <label>
      {messages?.legend}{' '}
      <select
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="">Select…</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const services = [
  { value: 'trim', label: 'Trim', details: '20 minutes · £20' },
  { value: 'cut', label: 'Cut', details: '30 minutes · £30' },
];
const staff = [
  { value: 'alex', label: 'Alex' },
  { value: 'sam', label: 'Sam' },
];
const exampleDate = '2027-01-02';

function Fixture() {
  const query = new URLSearchParams(location.search);
  const ServiceControl = query.has('custom-service')
    ? ServiceSelect
    : ServicePicker;
  const [service, setService] = useState('');
  const [member, setMember] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [times, setTimes] = useState<TimeSlotState>({ status: 'idle' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [booked, setBooked] = useState(false);
  const selectedService = services.find((option) => option.value === service);
  const selectedStaff = staff.find((option) => option.value === member);

  useEffect(() => {
    if (!date) return;
    const timer = window.setTimeout(() => {
      setTimes(
        date === exampleDate
          ? {
              status: 'ready',
              options: [
                { value: '9', label: '09:00' },
                { value: '10', label: '10:00' },
              ],
            }
          : { status: 'ready', options: [] },
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [date]);

  const appointment = {
    id: 'example',
    serviceName: 'Trim',
    customerName: 'Example Customer',
    staffName: 'Alex',
    timeLabel: '09:00–09:20',
    termsLabel: '20 minutes · £20',
    statusLabel: 'Reserved',
    phone: '555-0101',
    email: 'example@example.test',
    actions: <a href="#details">Read reservation details</a>,
  };

  return (
    <AppShell
      brand={<a href="#top">Example Studio</a>}
      navigation={
        <>
          <a href="#booking" aria-current="page">
            Book
          </a>
          <a href="#calendar">Calendar</a>
        </>
      }
      utilities={<a href="#details">Account</a>}
    >
      <div id="top">
        <PageHeader
          eyebrow="Component fixture"
          title="Booking components"
          description="A complete customer and staff example using the public package API."
        />
      </div>
      <div id="booking">
        <Panel title="Choose an appointment">
          <BookingForm
            contact={time ? { savedToAccount: true } : undefined}
            progress={{
              current: !service ? 1 : !member ? 2 : !time ? 3 : 4,
              steps: [
                { label: 'Treatment' },
                { label: 'Practitioner' },
                { label: 'Time' },
                { label: 'Review' },
              ],
            }}
            summary={
              time && selectedService && selectedStaff
                ? `${selectedService.label} with ${selectedStaff.label}`
                : undefined
            }
            error={error}
            pending={pending}
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              if (!form.get('email') && !form.get('phone')) {
                setError('Add a way to contact you.');
                return;
              }
              setError('');
              setPending(true);
              window.setTimeout(() => {
                setPending(false);
                setBooked(true);
              }, 1000);
            }}
            messages={{
              contactLegend: 'Contact information',
              nameLabel: 'Full name',
              emailLabel: 'Email address',
              phoneLabel: 'Telephone',
              contactNote: 'Choose a contact method.',
              accountNote: 'Saved to your profile.',
              submit: 'Reserve',
            }}
          >
            <ServiceControl
              options={services}
              value={service}
              onChange={setService}
              messages={{ legend: 'Treatment' }}
            />
            <StaffPicker
              options={staff}
              value={member}
              onChange={setMember}
              messages={{ legend: 'Practitioner' }}
            />
            <DatePicker
              value={date}
              onChange={(value) => {
                setDate(value);
                setTime('');
                setTimes({ status: value ? 'loading' : 'idle' });
              }}
              timeZone="Europe/London"
              messages={{
                legend: 'Calendar',
                label: 'Visit date',
                timeZoneNote: (zone) => `Studio clock: ${zone}.`,
              }}
            />
            <TimeSlotPicker
              state={times}
              value={time}
              onChange={setTime}
              messages={{
                legend: 'Start times',
                loading: 'Checking the calendar…',
                empty: 'Nothing open for that date.',
                available: (count) => `${count} openings.`,
              }}
            />
          </BookingForm>
        </Panel>
      </div>
      <div id="calendar">
        <Panel title="Staff calendar">
          <StaffSchedule
            appointments={query.has('empty') ? [] : [appointment]}
            filters={{
              action: '/',
              date: query.get('date') ?? exampleDate,
              staffMemberId: query.get('staff') ?? '',
              staff,
            }}
            messages={{
              empty: 'No reservations.',
              dayLabel: 'Schedule date',
              staffLabel: 'Filter by practitioner',
              allStaff: 'Everyone',
              showSchedule: 'Refresh calendar',
              appointmentTitle: (service, customer) =>
                `${customer}: ${service}`,
              appointmentTime: (time, member) => `${member} at ${time}`,
              phone: (phone) => `Telephone: ${phone}`,
              email: (email) => `Email address: ${email}`,
            }}
          />
        </Panel>
      </div>
      <div id="details">
        <Panel title={`Reservation ${booked ? 'saved' : 'example'}`}>
          <AppointmentDetails
            service="Trim"
            staff="Alex"
            day={exampleDate}
            startTime="09:00"
            endTime="09:20"
            duration="20 minutes"
            price="£20"
            status="Reserved"
            messages={{
              service: 'Treatment',
              staff: 'Practitioner',
              day: 'Date',
              time: 'Hours',
              duration: 'Length',
              price: 'Cost',
              status: 'State',
              timeRange: (start, end) => `${start} until ${end}`,
            }}
          />
        </Panel>
      </div>
      <Panel title="Foundation controls">
        <form
          onSubmit={(event) => event.preventDefault()}
          className="bui-booking-form"
        >
          <FormField
            label="Internal note"
            description="This demonstrates the reusable field wrapper."
          >
            <TextInput name="note" />
          </FormField>
          <ActionButton type="submit" variant="secondary">
            Save note
          </ActionButton>
        </form>
      </Panel>
    </AppShell>
  );
}

createRoot(document.getElementById('root')!).render(<Fixture />);
