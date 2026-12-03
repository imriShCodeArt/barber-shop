"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { useBooking } from "../providers/booking-provider";

export function ScheduleStep() {
  const booking = useBooking();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const showWaitlist = booking.slotsStatus === "ready" && booking.slots.length === 0;

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        {booking.openDates.map((item) => (
          <Button
            key={item.iso}
            onClick={() => booking.selectDate(item.iso)}
            variant={booking.date === item.iso ? "contained" : "outlined"}
            color={booking.date === item.iso ? "primary" : "inherit"}
            sx={{ borderColor: "divider" }}
          >
            {item.label}
          </Button>
        ))}
      </Stack>
      {booking.slotsStatus === "loading" ? <Typography>בודקים את הכיסא…</Typography> : null}
      {booking.slotsStatus === "error" ? (
        <Typography color="error">לא הצלחנו לטעון את היומן.</Typography>
      ) : null}
      {showWaitlist ? (
        <Stack
          component="form"
          spacing={1.5}
          onSubmit={(event) => {
            event.preventDefault();
            void booking.joinWaitlist({ name, phone, notes: notes || undefined });
          }}
        >
          <Typography color="text.secondary">אין שעות פנויות ביום הזה. אפשר להצטרף לרשימת ההמתנה.</Typography>
          <TextField label="שם" value={name} onChange={(event) => setName(event.target.value)} required />
          <TextField
            label="טלפון"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
            slotProps={{ htmlInput: { dir: "ltr" } }}
          />
          <TextField label="הערה" value={notes} onChange={(event) => setNotes(event.target.value)} />
          <Button type="submit" variant="outlined" disabled={booking.pending}>
            הוספה לרשימת ההמתנה
          </Button>
        </Stack>
      ) : null}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {booking.slots.map((slot) => (
          <Button
            key={slot.startsAt}
            variant={booking.slot?.startsAt === slot.startsAt ? "contained" : "outlined"}
            color={booking.slot?.startsAt === slot.startsAt ? "primary" : "inherit"}
            onClick={() => booking.selectSlot(slot)}
            sx={{ borderColor: "divider" }}
          >
            {slot.label}
          </Button>
        ))}
      </Box>
    </Stack>
  );
}
