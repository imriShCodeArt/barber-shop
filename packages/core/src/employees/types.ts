export interface Employee {
  id: string;
  businessId: string;
  userId: string | null;
  name: string;
  title: string | null;
  bio: string | null;
  active: boolean;
}
