export type Role = 'admin' | 'staff' | 'viewer';

export interface User {
  id: string;
  email: string;
  name?: string;
  role: Role;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  minQuantity: number | null;
  category: string;
  notes?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface DashboardSummary {
  totalItems: number;
  lowStock: InventoryItem[];
  categories: Record<string, number>;
}
