"use client";

import { formatDuration, formatMoney } from "@barbershop/ui";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { useBooking } from "../providers/booking-provider";

export function DetailsStep() {
  const booking = useBooking();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [payOnline, setPayOnline] = useState(false);
  const service = booking.selectedService;
  const addons = booking.selectedAddons;
  const totalCents = (service?.priceCents ?? 0) + addons.reduce((sum, addon) => sum + addon.priceCents, 0);
  const totalMinutes = (service?.durationMinutes ?? 0) + addons.reduce((sum, addon) => sum + addon.durationMinutes, 0);
  const dateLabel = booking.openDates.find((item) => item.iso === booking.date)?.label;
  const offer = [service?.name, ...addons.map((addon) => addon.name)].filter(Boolean).join(" + ");

  return (
    <Stack
      component="form"
      spacing={2}
      onSubmit={(event) => {
        event.preventDefault();
        void booking.submit({ name, email, phone, notes: notes || undefined }, payOnline);
      }}
    >
      <Stack spacing={0.5}>
        <Typography>
          {offer}
          {booking.selectedEmployee ? ` אצל ${booking.selectedEmployee.name}` : ""}
        </Typography>
        <Typography color="text.secondary">
          {[dateLabel, booking.slot?.label, formatDuration(totalMinutes)].filter(Boolean).join(" · ")}
        </Typography>
        <Typography>{formatMoney(totalCents)}</Typography>
      </Stack>
      <TextField label="שם" value={name} onChange={(event) => setName(event.target.value)} required />
      <TextField
        label="אימייל"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
        slotProps={{ htmlInput: { dir: "ltr" } }}
      />
      <TextField
        label="טלפון"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        required
        slotProps={{ htmlInput: { dir: "ltr" } }}
      />
      <TextField
        label="הערות"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        multiline
        minRows={3}
      />
      <RadioGroup value={payOnline ? "online" : "shop"} onChange={(event) => setPayOnline(event.target.value === "online")}>
        <FormControlLabel value="shop" control={<Radio />} label="תשלום במספרה" />
        <FormControlLabel value="online" control={<Radio />} label="תשלום עכשיו באתר" />
      </RadioGroup>
      <Typography variant="body2" color="text.secondary">
        התשלום באתר עובר דרך חשבון הסליקה של המספרה. בגרסת ההדגמה לא מוזנים פרטי כרטיס.
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {booking.cancellationNote}
      </Typography>
      <Button type="submit" variant="contained" disabled={booking.pending}>
        {booking.pending ? "קובעים…" : "אישור התור"}
      </Button>
    </Stack>
  );
}
