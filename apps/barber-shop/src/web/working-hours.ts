import { DenialError, ScheduleConflictError, ValidationError, type ApplicationBoundary, type StaffAccessRecord } from "@barber-shop/core";
import { field, optional, RequestError } from "./http.js";
import { staffForm, type Staff } from "./staff.js";
import { escape, fieldLabel, form, hidden, options, type Catalog, type formatters } from "./views.js";
import { canConfigure, staffNav } from "./workspace.js";

const route = "/staff/hours";
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const weekdayOptions = weekdays.map((name, index) => ({ id: String(index + 1), name }));
type Interval = Parameters<ApplicationBoundary["setWeeklySchedule"]>[0]["intervals"][number];
type Appointments = ScheduleConflictError["conflicts"];

function weekday(value: string) {
  if (!/^[1-7]$/.test(value)) throw new RequestError(400, "Choose a weekday.");
  return Number(value);
}

function date(value: string) {
  const parsed = new Date(`${value}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== value) {
    throw new RequestError(400, "Choose a valid date.");
  }
  return value;
}

function parseRows(values: URLSearchParams): Interval[] {
  return ["work", "break"].flatMap((kind) => {
    const starts = values.getAll(`${kind}-start`);
    const ends = values.getAll(`${kind}-end`);
    if (starts.length !== ends.length) throw new RequestError(400, "Each interval needs a start and end field.");
    return starts.map((startLocal, i) => ({ startLocal, endLocal: ends[i] ?? "", isBreak: kind === "break" }));
  });
}

function checkedRows(rows: Interval[]) {
  return rows.filter(({ startLocal, endLocal }) => startLocal || endLocal).map((row) => {
    if (!row.startLocal || !row.endLocal) throw new RequestError(400, "Fill in both times for each interval, or leave both empty.");
    return row;
  });
}

function rowFields(intervals: Interval[]): string {
  return ["work", "break"].map((kind) => {
    const label = kind === "work" ? "Working period" : "Break";
    const rows = intervals.filter((row) => row.isBreak === (kind === "break"));
    const visible = rows.length ? rows : [{ startLocal: "", endLocal: "" }];
    return visible.map((row, i) => `<fieldset><legend>${label} ${i + 1}</legend><div class="columns">
      ${fieldLabel("Start time", `${kind}-start`, "time", `value="${escape(row.startLocal)}"`)}
      ${fieldLabel("End time", `${kind}-end`, "time", `value="${escape(row.endLocal)}"`)}
    </div></fieldset>`).join("");
  }).join("");
}

type HoursPage = Staff & {
  access: StaffAccessRecord;
  workers: Catalog["workers"];
  today: string;
  timeZone: string;
  fmt: ReturnType<typeof formatters>;
};

export async function workingHours(app: ApplicationBoundary, input: HoursPage, query: URLSearchParams, post?: URLSearchParams) {
  if (!canConfigure(input.access)) throw new DenialError();
  const { workers, today, timeZone, fmt } = input;
  const nav = staffNav(input.access, route);
  if (!workers.length && !post) {
    return { content: `${nav}<p>Add a barber before setting working hours.</p><p><a href="/staff/services#team">Add a barber</a></p>` };
  }
  const values = post ?? query;
  const pickedWorker = optional(values, "worker");
  const worker = pickedWorker ? workers.find((row) => row.id === pickedWorker) : workers[0];
  if (!worker || (post && !pickedWorker)) throw new RequestError(400, "Choose an active barber.");
  const workerId = worker.id;
  const day = weekday(optional(values, "weekday") ?? String(new Date(`${today}T12:00:00Z`).getUTCDay() || 7));
  const selectedDate = date(optional(values, "date") ?? today);
  const editor = post ? field(post, "editor") : undefined;
  if (editor !== undefined && editor !== "weekly" && editor !== "date") throw new RequestError(400, "Choose a schedule to edit.");
  const unavailability = post?.get("disruption") === "yes";
  const workerUrl = (weekday: number, localDate = selectedDate) =>
    `${route}?${new URLSearchParams({ worker: workerId, weekday: String(weekday), date: localDate })}`;
  const weekly = await app.ports.store.listWorkingHours(workerId);
  const exceptions = await app.ports.store.listScheduleExceptions(workerId);
  const exception = exceptions.find((entry) => entry.localDate === selectedDate);
  const copy = !post && optional(query, "copy-from");
  const source = copy ? weekday(copy) : day;
  let recurringRows: Interval[] = weekly.filter((row) => row.weekday === source);
  let dateRows = exception?.intervals ?? weekly.filter((row) => row.weekday === (new Date(`${selectedDate}T12:00:00Z`).getUTCDay() || 7));
  let status = 200;
  let message = "";
  let conflicts: Appointments = [];
  if (post) {
    const action = field(post, "task");
    const submitted = parseRows(post);
    if (action === "add-work" || action === "add-break") {
      const isBreak = action === "add-break";
      if (!submitted.some((row) => row.isBreak === isBreak && !row.startLocal && !row.endLocal)) {
        submitted.push({ startLocal: "", endLocal: "", isBreak });
      }
    } else {
      try {
        const actor = { actorIdentityId: input.actorIdentityId, businessId: input.businessId, workerId };
        if (editor === "weekly" && action === "save") {
          await app.setWeeklySchedule({ ...actor, weekday: day, intervals: checkedRows(submitted) });
        } else if (editor === "date" && action === "clear") {
          await app.clearScheduleException({ ...actor, localDate: selectedDate });
        } else if (editor === "date" && (action === "save" || action === "off")) {
          await app.setScheduleException({
            ...actor, localDate: selectedDate, intervals: action === "off" ? [] : checkedRows(submitted), isDisruption: unavailability,
          });
        } else {
          throw new RequestError(400, "Choose a schedule action.");
        }
        return { next: `${workerUrl(day)}&saved=1#${editor === "date" ? "date-exception" : "weekly-editor"}` };
      } catch (error) {
        if (!(error instanceof RequestError || error instanceof ValidationError)) throw error;
        status = error instanceof RequestError ? error.status : 409;
        message = error instanceof ScheduleConflictError
          ? "Hours weren’t changed. Resolve these appointments before saving this change."
          : error.message;
        if (error instanceof ScheduleConflictError) conflicts = error.conflicts;
      }
    }
    if (editor === "weekly") recurringRows = submitted;
    else dateRows = submitted;
  }
  const submit = (value: string, label: string, primary = false) =>
    `<button name="task" value="${value}"${primary ? "" : ' class="auxiliary"'}>${label}</button>`;
  const controls = `<div class="actions">${submit("add-work", "Add working period")}${submit("add-break", "Add break")}</div>`;
  const editorForm = (kind: string, content: string) =>
    `<form method="post" action="${route}#${kind === "date" ? "date-exception" : "weekly-editor"}">
      ${hidden("worker", workerId)}${hidden("weekday", String(day))}${hidden("date", selectedDate)}${hidden("editor", kind)}${content}</form>`;
  const errors = message ? `<div role="alert"><p>${escape(message)}</p>${conflicts.length ? `<ul>${conflicts.map((item) =>
    `<li><a href="/appointment?id=${encodeURIComponent(item.appointmentId)}">${escape(fmt.date(item.start))}</a></li>`).join("")}</ul>` : ""}</div>` : "";
  const content = `${nav}<p class="lead">Set when customers can book. All times are in ${escape(timeZone)}.</p>
    ${!post && query.get("saved") === "1" ? '<p class="notice" role="status">Hours saved. <a href="/?preview=1">Preview customer booking</a></p>' : ""}
    ${workers.length === 1 ? `<p>Barber: <strong>${escape(worker.name)}</strong></p>` : `<form method="get" action="${route}">
      <label>Barber<select name="worker">${options(workers, workerId)}</select></label><button>Show hours</button></form>`}
    <h2>Weekly schedule</h2><ul class="week">${weekdayOptions.map(({ id, name }) => {
      const intervals = weekly.filter((row) => row.weekday === Number(id));
      const hours = intervals.filter((row) => !row.isBreak);
      return `<li><a href="${escape(workerUrl(Number(id)))}#weekly-editor"${day === Number(id) ? ' aria-current="page"' : ""}>${name}</a>
        ${hours.length ? intervals.map((row) => `<p>${escape(row.startLocal)}–${escape(row.endLocal)}${row.isBreak ? " (break)" : ""}</p>`).join("") : "<p>Not working</p>"}</li>`;
    }).join("")}</ul>
    <section id="weekly-editor"><h3>Edit ${weekdays[day - 1]}</h3>
      <p class="hint">Leave both times empty to remove an interval.</p>${editor === "weekly" ? errors : ""}
      ${copy ? `<p class="notice">Showing ${weekdays[source - 1]}’s hours. Save to replace ${weekdays[day - 1]}’s schedule.</p>` : ""}
      ${editorForm("weekly", `${rowFields(recurringRows)}${submit("save", "Save weekly hours", true)}${controls}`)}
      <details><summary>Copy saved hours to another day</summary><form method="get" action="${route}#weekly-editor">
      ${hidden("worker", workerId)}${hidden("date", selectedDate)}${hidden("copy-from", String(day))}
      <label>Copy ${weekdays[day - 1]} to<select name="weekday" required><option value="">Choose a weekday</option>
      ${options(weekdayOptions.filter((option) => Number(option.id) !== day))}</select></label><button>Review copied hours</button></form></details>
    </section>
    <section id="date-exception"><h2>One-off changes</h2><p>Change hours for one date without editing the weekly schedule.</p>
      <form method="get" action="${route}#date-exception">${hidden("worker", workerId)}${hidden("weekday", String(day))}
      ${fieldLabel("Date", "date", "date", `required value="${escape(selectedDate)}"`)}<button>Show this date</button></form>
      ${exceptions.filter((entry) => entry.localDate >= today).length ? `<p>Upcoming exceptions:</p><ul>${exceptions.filter((entry) => entry.localDate >= today).map((entry) =>
        `<li><a href="${escape(workerUrl(day, entry.localDate))}#date-exception">${escape(entry.localDate)}</a> — ${entry.intervals.some((row) => !row.isBreak) ? "Changed hours" : "Day off"}</li>`).join("")}</ul>` : ""}
      <h3>${escape(selectedDate)}${exception ? " · Custom hours" : " · Weekly hours"}</h3>
      ${editor === "date" ? errors : ""}
      ${editorForm("date", `${rowFields(dateRows)}<label><span><input type="checkbox" name="disruption" value="yes"${(editor === "date" ? unavailability : exception?.isDisruption) ? " checked" : ""}>
      Unexpected disruption (keep existing bookings, but flag affected appointments)</span></label>
      <div class="actions">${submit("save", "Save hours for this date", true)}${submit("off", "Take this day off")}
      ${exception ? submit("clear", "Restore weekly hours") : ""}</div>${controls}`)}
    </section>
    <details><summary>Close the whole shop</summary><p>Use UTC for both start and end.</p>
      ${staffForm("closure", "Add closure", [["Start (UTC, e.g. 2026-12-14T15:00:00.000Z)", "start"], ["End (UTC)", "end"]],
        '<label><span><input type="checkbox" name="disruption" value="yes"> Unexpected disruption</span></label>')}</details>`;
  return { content, status };
}
