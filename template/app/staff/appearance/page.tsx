import type { Metadata } from 'next';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { Button } from '@/app/_components/ui/button';
import { getInjection } from '@/di/container';
import { UI_TEMPLATES } from '@/src/entities/models/presentation';

import { selectPresentation } from './actions';
import { loadStaffSettings } from '../staff-session';
import { StaffAccessDenied, StaffPageFrame } from '../staff-ui';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.staff.presentation.pageTitle };
}

export default async function AppearancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [locale, config, template, query] = await Promise.all([
    getLocale(),
    loadStaffSettings(),
    getInjection('IPresentationController').current(),
    searchParams,
  ]);
  const m = getMessages(locale);
  const sm = m.staff;
  const copy = sm.presentation;

  if (!config) return <StaffAccessDenied m={sm} />;
  if (config.role !== 'owner') {
    return <StaffAccessDenied m={sm} detail={sm.denied.layout} />;
  }

  return (
    <StaffPageFrame
      title={copy.title}
      active="/staff/appearance"
      owner
      businessName={config.business?.name}
      m={sm}
    >
      <p className="max-w-2xl leading-7 text-muted-foreground">
        {copy.description}
      </p>
      <section aria-labelledby="layout-questions" className="grid gap-2">
        <h2 id="layout-questions" className="text-lg font-semibold">
          {copy.questionsLabel}
        </h2>
        <ul className="grid list-disc gap-1 ps-5">
          <li>{copy.questionBooking}</li>
          <li>{copy.questionSchedule}</li>
        </ul>
      </section>
      {query.error === 'choice' && <p role="alert">{copy.chooseError}</p>}
      <form action={selectPresentation}>
        <fieldset className="grid gap-4">
          <legend className="sr-only">{copy.title}</legend>
          {UI_TEMPLATES.map((id) => {
            const option = copy.templates[id];
            const headingId = `layout-${id}`;
            return (
              <article key={id} className="grid gap-3 rounded-lg border p-4">
                <h2 id={headingId} className="text-xl font-semibold">
                  <label htmlFor={headingId + '-choice'}>{option.name}</label>
                </h2>
                <input
                  id={headingId + '-choice'}
                  type="radio"
                  name="template"
                  value={id}
                  defaultChecked={template === id}
                  required
                  className="size-4"
                />
                {template === id && <p>{copy.current}</p>}
                <p>
                  <span className="font-medium">{copy.fitLabel}. </span>
                  {option.fit}
                </p>
                <section aria-label={copy.exampleLabel} className="grid gap-1">
                  <h3 className="font-medium">{copy.exampleLabel}</h3>
                  <p>
                    {copy.customerPreview}: {option.customer}
                  </p>
                  <p>
                    {copy.staffPreview}: {option.practitioner}.{' '}
                    {option.staffScene}
                  </p>
                  <p>{option.service}</p>
                </section>
                <section aria-label={copy.statusLabel} className="grid gap-1">
                  <h3 className="font-medium">{copy.statusLabel}</h3>
                  <ul className="list-disc ps-5">
                    <li>{copy.baselineReady}</li>
                    <li>{option.specializedPreview}</li>
                  </ul>
                </section>
              </article>
            );
          })}
          <Button type="submit" className="justify-self-start">
            {copy.useThis}
          </Button>
        </fieldset>
      </form>
    </StaffPageFrame>
  );
}
