"use client";

import Box from "@mui/material/Box";
import Link from "next/link";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

export function CustomerTable({
  rows,
}: {
  rows: Array<{ id: string; href?: string; name: string; email: string; phone: string; visits: number }>;
}) {
  if (rows.length === 0) return <Typography color="text.secondary">אין לקוחות עדיין.</Typography>;

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>שם</TableCell>
          <TableCell>אימייל</TableCell>
          <TableCell>טלפון</TableCell>
          <TableCell align="right">ביקורים</TableCell>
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
            <TableCell>
              <Box component="bdi" dir="ltr">
                {row.email}
              </Box>
            </TableCell>
            <TableCell>
              <Box component="bdi" dir="ltr">
                {row.phone}
              </Box>
            </TableCell>
            <TableCell align="right">{row.visits}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
