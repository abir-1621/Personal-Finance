export type Role = "ADMIN" | "MEMBER";

export type DepositStatus = "PENDING" | "APPROVED" | "REJECTED";

export type DepositType = "MONTHLY" | "EXTRA";

export type ShareIncreaseStatus = "AWAITING_DEPOSIT" | "COMPLETED" | "CANCELLED";

export type ProfileUpdateStatus = "PENDING" | "APPROVED" | "REJECTED";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  assigned_shares: number;
  is_active: boolean;
  must_change_password: boolean;
  phone: string | null;
  address: string | null;
  nominee_name: string | null;
  nominee_phone: string | null;
  nominee_nid: string | null;
  nominee_relation: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileUpdateRequest = {
  id: string;
  member_id: string;
  phone: string;
  address: string;
  nominee_name: string;
  nominee_phone: string;
  nominee_nid: string | null;
  nominee_relation: string | null;
  status: ProfileUpdateStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Setting = {
  id: string;
  share_price: number;
  currency: string;
  goal_amount: number;
  updated_by: string | null;
  updated_at: string;
};

export type Deposit = {
  id: string;
  member_id: string;
  deposit_month: string;
  deposit_date: string;
  deposit_type: DepositType;
  share_increase_id: string | null;
  share_count_snapshot: number;
  share_price_snapshot: number;
  amount: number;
  status: DepositStatus;
  note: string | null;
  receipt_path: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ShareIncrease = {
  id: string;
  member_id: string;
  previous_shares: number;
  added_shares: number;
  new_shares: number;
  per_share_baseline: number;
  required_amount: number;
  status: ShareIncreaseStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AuditLog = {
  id: string;
  action: string;
  table_name: string;
  record_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  performed_by: string | null;
  created_at: string;
};

export type ActionState = {
  error?: string;
  success?: string;
};
