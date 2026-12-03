import "dotenv/config";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { addDays, civilDateInZone, weekday, zonedCivilTimeToUtc } from "@barbershop/core";
import { createPrismaClient } from "../src/client";

const scrypt = promisify(scryptCallback);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("base64url");
  const derived = (await scrypt(password, salt, 32)) as Buffer;
  return `scrypt$${salt}$${derived.toString("base64url")}`;
}

const timeZone = "Asia/Jerusalem";

const weekdayWindows = [
  { dayOfWeek: 0, startMinute: 9 * 60, endMinute: 19 * 60 },
  { dayOfWeek: 1, startMinute: 9 * 60, endMinute: 19 * 60 },
  { dayOfWeek: 2, startMinute: 9 * 60, endMinute: 19 * 60 },
  { dayOfWeek: 3, startMinute: 9 * 60, endMinute: 19 * 60 },
  { dayOfWeek: 4, startMinute: 9 * 60, endMinute: 19 * 60 },
  { dayOfWeek: 5, startMinute: 8 * 60, endMinute: 14 * 60 },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }

  const db = createPrismaClient(connectionString);
  const existing = await db.business.findUnique({ where: { slug: "northline" } });
  if (existing) {
    console.log("מספרת נורת׳ליין כבר נזרעה.");
    await db.$disconnect();
    return;
  }

  const passwordHash = await hashPassword("northline");
  const business = await db.business.create({
    data: {
      id: "bus_northline",
      slug: "northline",
      name: "מספרת נורת׳ליין",
      timezone: timeZone,
      phone: "03-555-0148",
      email: "hello@northline.example",
      address: "אלנבי 48, תל אביב",
      bufferMinutes: 10,
      reminderLeadMinutes: 24 * 60,
    },
  });

  const staffHash = await hashPassword("staff");
  const managerHash = await hashPassword("manager");

  await db.user.createMany({
    data: [
      {
        id: "usr_miles",
        businessId: business.id,
        email: "hello@northline.example",
        name: "יונתן אביב",
        passwordHash,
        role: "OWNER",
      },
      {
        id: "usr_manager",
        businessId: business.id,
        email: "manager@northline.example",
        name: "רוני מזרחי",
        passwordHash: managerHash,
        role: "ADMIN",
      },
      {
        id: "usr_maya",
        businessId: business.id,
        email: "maya@northline.example",
        name: "מאיה לוי",
        passwordHash: staffHash,
        role: "STAFF",
      },
    ],
  });

  await db.employee.createMany({
    data: [
      {
        id: "emp_miles",
        businessId: business.id,
        userId: "usr_miles",
        name: "יונתן אביב",
        title: "בעלים",
        bio: "פיידים, תספורות קלאסיות במספריים, ותער ישר לפי בקשה.",
      },
      {
        id: "emp_june",
        businessId: business.id,
        userId: "usr_maya",
        name: "מאיה לוי",
        title: "ספרית",
        bio: "עבודת מכונה מדויקת ועיצוב זקן שנשאר במקום.",
      },
      {
        id: "emp_samir",
        businessId: business.id,
        name: "אדם חדד",
        title: "ספר",
        bio: "גילוח במגבת חמה ותספורות בלי למהר.",
      },
    ],
  });

  await db.service.createMany({
    data: [
      {
        id: "svc_haircut",
        businessId: business.id,
        name: "תספורת קלאסית",
        description: "ייעוץ, תספורת וגימור נקי.",
        durationMinutes: 45,
        priceCents: 9000,
      },
      {
        id: "svc_fade",
        businessId: business.id,
        name: "פייד",
        description: "פייד צמוד, מספריים למעלה וקו נקי.",
        durationMinutes: 45,
        priceCents: 11000,
      },
      {
        id: "svc_beard",
        businessId: business.id,
        name: "סידור זקן",
        description: "צורה, קו ומגבת חמה.",
        durationMinutes: 30,
        priceCents: 5500,
      },
      {
        id: "svc_shave",
        businessId: business.id,
        name: "גילוח במגבת חמה",
        description: "אדים, תער ישר וגימור קר.",
        durationMinutes: 45,
        priceCents: 9500,
      },
      {
        id: "svc_combo",
        businessId: business.id,
        name: "תספורת וגילוח",
        description: "תספורת ואחריה גילוח מלא בתער.",
        durationMinutes: 75,
        priceCents: 17000,
      },
    ],
  });

  await db.addon.createMany({
    data: [
      {
        id: "add_brows",
        businessId: business.id,
        name: "סידור גבות",
        description: "ניקוי וצורה קצרה בסוף התור.",
        durationMinutes: 10,
        priceCents: 3000,
      },
      {
        id: "add_wax",
        businessId: business.id,
        name: "שעווה",
        description: "שעווה נקודתית לפי הצורך.",
        durationMinutes: 15,
        priceCents: 4000,
      },
    ],
  });

  await db.employeeService.createMany({
    data: [
      ["emp_miles", "svc_haircut"],
      ["emp_miles", "svc_fade"],
      ["emp_miles", "svc_beard"],
      ["emp_miles", "svc_shave"],
      ["emp_miles", "svc_combo"],
      ["emp_june", "svc_haircut"],
      ["emp_june", "svc_fade"],
      ["emp_june", "svc_beard"],
      ["emp_samir", "svc_haircut"],
      ["emp_samir", "svc_beard"],
      ["emp_samir", "svc_shave"],
      ["emp_samir", "svc_combo"],
    ].map(([employeeId, serviceId]) => ({ employeeId, serviceId })),
  });

  await db.availabilityWindow.createMany({
    data: ["emp_miles", "emp_june", "emp_samir"].flatMap((employeeId) =>
      weekdayWindows.map((window) => ({ employeeId, ...window })),
    ),
  });

  const today = civilDateInZone(new Date(), timeZone);
  let nextOpenDay = today;
  while (weekday(nextOpenDay) !== 0) {
    nextOpenDay = addDays(nextOpenDay, 1);
  }
  const startsAt = zonedCivilTimeToUtc(nextOpenDay, 10 * 60, timeZone);
  const pastDay = addDays(today, -1);
  const pastStart = zonedCivilTimeToUtc(pastDay, 11 * 60, timeZone);

  await db.customer.create({
    data: {
      id: "cus_jordan",
      businessId: business.id,
      name: "יובל אליאס",
      email: "yuval@example.com",
      phone: "052-555-0199",
    },
  });

  await db.appointment.create({
    data: {
      id: "apt_jordan",
      businessId: business.id,
      employeeId: "emp_miles",
      serviceId: "svc_haircut",
      customerId: "cus_jordan",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 55 * 60_000),
      status: "CONFIRMED",
      priceCents: 9000,
      durationMinutes: 45,
      bufferMinutes: 10,
      manageToken: "demo-jordan",
    },
  });

  await db.appointment.create({
    data: {
      id: "apt_yuval_last",
      businessId: business.id,
      employeeId: "emp_miles",
      serviceId: "svc_fade",
      customerId: "cus_jordan",
      startsAt: pastStart,
      endsAt: new Date(pastStart.getTime() + 55 * 60_000),
      status: "COMPLETED",
      priceCents: 11000,
      durationMinutes: 45,
      bufferMinutes: 10,
      manageToken: "demo-yuval-last",
    },
  });

  await db.payment.create({
    data: {
      id: "pay_yuval_last",
      businessId: business.id,
      appointmentId: "apt_yuval_last",
      method: "CASH",
      status: "PAID",
      amountCents: 11000,
    },
  });

  console.log("נזרעה מספרת נורת׳ליין. בעלים: northline · מנהל: manager · צוות: staff");
  await db.$disconnect();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
