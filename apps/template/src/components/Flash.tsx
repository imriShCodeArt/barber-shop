import Typography from "@mui/material/Typography";

export function Flash({ message }: { message?: string }) {
  if (!message) return null;
  return <Typography color="error">{message}</Typography>;
}
