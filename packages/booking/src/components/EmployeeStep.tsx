"use client";

import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useBooking } from "../providers/booking-provider";

export function EmployeeStep() {
  const booking = useBooking();

  if (booking.employeesForService.length === 0) {
    return <Typography color="text.secondary">אין ספר שמציע את השירות הזה.</Typography>;
  }

  return (
    <Stack spacing={1.25}>
      {booking.employeesForService.map((employee) => (
        <Button
          key={employee.id}
          onClick={() => booking.selectEmployee(employee.id)}
          variant="outlined"
          color="inherit"
          sx={{ justifyContent: "flex-start", borderRadius: 1, px: 2, py: 1.5, borderColor: "divider" }}
        >
          <Stack sx={{ alignItems: "flex-start" }}>
            <Typography sx={{ fontWeight: 650 }}>{employee.name}</Typography>
            {employee.title ? (
              <Typography variant="body2" color="text.secondary">
                {employee.title}
              </Typography>
            ) : null}
          </Stack>
        </Button>
      ))}
    </Stack>
  );
}
