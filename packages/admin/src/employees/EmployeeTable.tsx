"use client";

import Link from "next/link";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

export function EmployeeTable({
  rows,
}: {
  rows: Array<{ id: string; href?: string; name: string; title: string; services: string }>;
}) {
  if (rows.length === 0) return <Typography color="text.secondary">אין ספרים עדיין.</Typography>;

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>שם</TableCell>
          <TableCell>תפקיד</TableCell>
          <TableCell>שירותים</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              {row.href ? (
                <Link href={row.href} style={{ color: "inherit" }}>
                  {row.name}
                </Link>
              ) : (
                row.name
              )}
            </TableCell>
            <TableCell>{row.title}</TableCell>
            <TableCell>{row.services}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
