import { getFirebaseAuth } from '../core/auth/firebase';

const MSSQL_API_URL = (
  import.meta.env.VITE_MSSQL_API_URL || 'http://localhost:3001'
).replace(/\/+$/, '');

const MSSQL_API_TOKEN = (import.meta.env.VITE_MSSQL_API_TOKEN || '').trim();

async function getAuthHeaders(): Promise<Record<string, string>> {
  const auth = getFirebaseAuth();
  if (auth) {
    await auth.authStateReady();
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      return { Authorization: `Bearer ${idToken}` };
    }
  }
  if (MSSQL_API_TOKEN) {
    return {
      Authorization: `Bearer ${MSSQL_API_TOKEN}`,
      'x-api-key': MSSQL_API_TOKEN,
    };
  }
  return {};
}

export interface MssqlStation {
  StoreID: number;
  StationName: string;
}

export type MssqlCashTransactionRow = Record<string, unknown>;

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const authHeaders = await getAuthHeaders();
  let response: Response;
  try {
    response = await fetch(`${MSSQL_API_URL}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers || {}),
      },
      ...init,
    });
  } catch {
    throw new Error(
      `Cannot reach MSSQL API at ${MSSQL_API_URL}. Make sure mssql-api is running and VPN is connected.`
    );
  }

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new Error(`Invalid response from MSSQL API (HTTP ${response.status}).`);
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || `MSSQL API error (HTTP ${response.status}).`);
  }

  return (payload.data ?? ([] as unknown as T));
}

export const mssqlService = {
  getApiUrl(): string {
    return MSSQL_API_URL;
  },

  async checkHealth(): Promise<Record<string, unknown>[]> {
    return requestJson<Record<string, unknown>[]>('/api/velox-health');
  },

  async getStations(): Promise<MssqlStation[]> {
    return requestJson<MssqlStation[]>('/api/stations');
  },

  async getCashTransactions(params: {
    startDate: string;
    endDate: string;
    storeID: number | null;
  }): Promise<MssqlCashTransactionRow[]> {
    return requestJson<MssqlCashTransactionRow[]>('/api/cash-transactions', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },
};
