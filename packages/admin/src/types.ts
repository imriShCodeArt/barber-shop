export interface AdminNavItem {
  href: string;
  label: string;
}

export interface AppointmentRow {
  id: string;
  href?: string;
  when: string;
  customer: string;
  service: string;
  employee: string;
  status: string;
  price: string;
}

export interface Stat {
  label: string;
  value: string;
}

export interface BarStat {
  label: string;
  value: number;
  display: string;
}

export interface Field {
  label: string;
  value: string;
}
