import { DashboardSummary, InventoryItem, User } from './types';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || 'Request failed');
  }
  return res.json();
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  const res = await fetch('/api/inventory');
  return handleResponse(res);
}

export async function fetchDashboard(): Promise<DashboardSummary> {
  const res = await fetch('/api/dashboard');
  return handleResponse(res);
}

export async function saveItem(
  token: string,
  item: Partial<InventoryItem> & { id?: string }
): Promise<InventoryItem> {
  const method = item.id ? 'PUT' : 'POST';
  const url = item.id ? `/api/inventory/${item.id}` : '/api/inventory';
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(item)
  });
  return handleResponse(res);
}

export async function deleteItem(token: string, id: string) {
  const res = await fetch(`/api/inventory/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    throw new Error('Unable to delete item');
  }
}

export async function fetchUsers(token: string): Promise<User[]> {
  const res = await fetch('/api/users', {
    headers: { Authorization: `Bearer ${token}` }
  });
  return handleResponse(res);
}

export async function updateUser(token: string, user: User): Promise<User> {
  const res = await fetch(`/api/users/${user.id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(user)
  });
  return handleResponse(res);
}

export async function devLogin(email: string) {
  const res = await fetch('/auth/dev-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  return handleResponse<{ token: string; user: User }>(res);
}
