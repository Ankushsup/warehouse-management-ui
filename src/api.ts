declare const __API_BASE_URL__: string;

export type Role = 'admin' | 'auditor' | 'technician';
export type User = { id: number; username: string; role: Role; is_active: boolean; is_managed: boolean };
export type Session = { access: string; user: User };
export type Pallet = {
  id: number;
  number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
  loaded_at: string;
};
export type Location = { code: string; state: 'free' | 'occupied' | 'transfer'; pallet: Pallet | null };
export type Floor = { locations: Location[]; capacity: number };
export type Shuttle = { identifier: string; status: string; battery_percentage: number };
export type Day = { date: string; occupied: number; free: number };
export type Dashboard = { capacity: number; occupied: number; free: number; history: Day[]; pallets: Pallet[] };
export type LoadInput = Pick<Pallet, 'number' | 'barcode' | 'product_name' | 'quantity' | 'location'>;
export type AccountInput = { username?: string; password?: string; role?: 'auditor' | 'technician'; is_active?: boolean };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const fieldLabels: Record<string, string> = {
  number: 'Pallet number', barcode: 'Barcode', product_name: 'Product name', quantity: 'Quantity',
  location: 'Destination', username: 'Username', password: 'Password', role: 'Role',
};

function describeError(data: unknown, status: number) {
  if (data && typeof data === 'object') {
    const messages = Object.entries(data).flatMap(([field, value]) => {
      const values = Array.isArray(value) ? value : [value];
      const label = fieldLabels[field];
      return values.filter((item): item is string => typeof item === 'string')
        .map(item => label ? `${label} · ${item}` : item);
    });
    if (messages.length) return messages.join(' ');
  }
  return `Request failed (HTTP ${status}). Try again.`;
}

async function request<T>(
  path: string,
  token?: string,
  method = 'GET',
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${__API_BASE_URL__}${path}`, {
      method, signal, cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, 'Could not reach the warehouse API. Check your connection and try again.');
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token) window.dispatchEvent(new CustomEvent('session-expired', { detail: token }));
    throw new ApiError(response.status, describeError(data, response.status));
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) => request<Session>('/api/auth/login/', undefined, 'POST', { username, password }),
  me: (token: string, signal: AbortSignal) => request<User>('/api/auth/me/', token, 'GET', undefined, signal),
  floor: (token: string, signal: AbortSignal) => request<Floor>('/api/warehouse/map/', token, 'GET', undefined, signal),
  shuttle: (token: string, signal: AbortSignal) => request<Shuttle>('/api/shuttle/', token, 'GET', undefined, signal),
  dashboard: (token: string, signal: AbortSignal) => request<Dashboard>('/api/dashboard/', token, 'GET', undefined, signal),
  users: (token: string, signal: AbortSignal) => request<User[]>('/api/users/', token, 'GET', undefined, signal),
  load: (token: string, input: LoadInput) => request<Pallet>('/api/warehouse/load/', token, 'POST', input),
  unload: (token: string, pallet: Pallet) => request<void>(`/api/warehouse/${pallet.location}/unload/`, token, 'POST', { pallet_id: pallet.id }),
  createUser: (token: string, input: AccountInput) => request<User>('/api/users/', token, 'POST', input),
  updateUser: (token: string, id: number, input: AccountInput) => request<User>(`/api/users/${id}/`, token, 'PATCH', input),
};
