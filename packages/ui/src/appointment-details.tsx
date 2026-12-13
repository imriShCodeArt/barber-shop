export type AppointmentDetailsProps = {
  service: string;
  staff: string;
  day: string;
  startTime: string;
  endTime: string;
  duration: string;
  price: string;
  status?: string;
  messages?: {
    service?: string;
    staff?: string;
    day?: string;
    time?: string;
    duration?: string;
    price?: string;
    status?: string;
    timeRange?: (start: string, end: string) => string;
  };
};

export function AppointmentDetails({
  service,
  staff,
  day,
  startTime,
  endTime,
  duration,
  price,
  status,
  messages,
}: AppointmentDetailsProps) {
  return (
    <dl className="bui-appointment-details">
      <dt>{messages?.service ?? 'Service'}</dt>
      <dd>{service}</dd>
      <dt>{messages?.staff ?? 'With'}</dt>
      <dd>{staff}</dd>
      <dt>{messages?.day ?? 'Day'}</dt>
      <dd>{day}</dd>
      <dt>{messages?.time ?? 'Time'}</dt>
      <dd>
        {messages?.timeRange?.(startTime, endTime) ??
          `${startTime} to ${endTime}`}
      </dd>
      <dt>{messages?.duration ?? 'Duration'}</dt>
      <dd>{duration}</dd>
      <dt>{messages?.price ?? 'Price'}</dt>
      <dd>{price}</dd>
      {status !== undefined && (
        <>
          <dt>{messages?.status ?? 'Status'}</dt>
          <dd>{status}</dd>
        </>
      )}
    </dl>
  );
}
