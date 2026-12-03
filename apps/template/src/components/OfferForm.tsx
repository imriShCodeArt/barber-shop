import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export function OfferForm({
  action,
  title,
  offer,
}: {
  action: (formData: FormData) => Promise<void>;
  title: string;
  offer?: {
    id: string;
    name: string;
    description: string | null;
    durationMinutes: number;
    priceCents: number;
    active: boolean;
  };
}) {
  return (
    <Stack component="form" action={action} spacing={1.5} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 2 }}>
      <Typography variant="h4">{title}</Typography>
      {offer ? <input type="hidden" name="id" value={offer.id} /> : null}
      <TextField name="name" label="שם" defaultValue={offer?.name ?? ""} required />
      <TextField name="description" label="תיאור" defaultValue={offer?.description ?? ""} />
      <TextField
        name="duration"
        label="משך בדקות"
        type="number"
        defaultValue={offer?.durationMinutes ?? 30}
        required
        slotProps={{ htmlInput: { min: 5, max: 480 } }}
      />
      <TextField
        name="price"
        label="מחיר בשקלים"
        type="number"
        defaultValue={(offer?.priceCents ?? 0) / 100}
        required
        slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
      />
      <label>
        <input type="checkbox" name="active" defaultChecked={offer?.active ?? true} /> פעיל
      </label>
      <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
        שמירה
      </Button>
    </Stack>
  );
}
