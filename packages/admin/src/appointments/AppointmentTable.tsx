"use client";

import Link from "next/link";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { AppointmentRow } from "../types";

export function AppointmentTable({
  rows,
  empty = "אין תורים עדיין.",
}: {
  rows: AppointmentRow[];
  empty?: string;
}) {
  if (rows.length === 0) return <Typography color="text.secondary">{empty}</Typography>;

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>מתי</TableCell>
          <TableCell>לקוח</TableCell>
          <TableCell>שירות</TableCell>
          <TableCell>ספר</TableCell>
          <TableCell>סטטוס</TableCell>
          <TableCell align="right">מחיר</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              {row.href ? (
                <Link href={row.href} style={{ color: "inherit" }}>
                  {row.when}
                </Link>
              ) : (
                row.when
              )}
            </TableCell>
            <TableCell>{row.customer}</TableCell>
            <TableCell>{row.service}</TableCell>
            <TableCell>{row.employee}</TableCell>
            <TableCell>{row.status}</TableCell>
            <TableCell align="right">{row.price}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
