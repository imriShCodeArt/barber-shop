"use client";

import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

export function ServiceTable({
  rows,
}: {
  rows: Array<{ id: string; name: string; duration: string; price: string }>;
}) {
  if (rows.length === 0) return <Typography color="text.secondary">אין שירותים עדיין.</Typography>;

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>שירות</TableCell>
          <TableCell>משך</TableCell>
          <TableCell align="right">מחיר</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>{row.name}</TableCell>
            <TableCell>{row.duration}</TableCell>
            <TableCell align="right">{row.price}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
