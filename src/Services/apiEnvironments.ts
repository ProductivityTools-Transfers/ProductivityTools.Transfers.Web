export interface ApiEnvironment {
  id: string;
  name: string;
  apiUrl: string;
}

export const STORAGE_KEY = "transfers.apiEnvironment";
export const DEFAULT_API_ENVIRONMENT_ID = "prod";

export const API_ENVIRONMENTS: readonly ApiEnvironment[] = Object.freeze([
  {
    id: "prod",
    name: "Prod (transfers-api)",
    apiUrl: "https://transfers-api.productivitytools.top",
  },
  {
    id: "m900",
    name: "m900",
    apiUrl: "https://transfers-api-m900.productivitytools.top",
  },
  {
    id: "m710q",
    name: "m710q",
    apiUrl: "https://transfers-api-m710q.productivitytools.top",
  },
  {
    id: "local",
    name: "Local (:7250)",
    apiUrl: "https://localhost:7250",
  },
]);

export function readStoredApiEnvironmentId(): string | null {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function resolveApiEnvironment(defaultId: string = DEFAULT_API_ENVIRONMENT_ID): ApiEnvironment {
  const byId = (id: string | null) => (id ? API_ENVIRONMENTS.find((e) => e.id === id) : undefined);
  return byId(readStoredApiEnvironmentId()) || byId(defaultId) || API_ENVIRONMENTS[0];
}

export function storeApiEnvironment(id: string): ApiEnvironment | null {
  const target = API_ENVIRONMENTS.find((e) => e.id === id);
  if (!target) {
    return null;
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, target.id);
    }
  } catch {
    // Ignore storage errors
  }
  return target;
}

export function getCurrentApiEnvironment(): ApiEnvironment {
  return resolveApiEnvironment(DEFAULT_API_ENVIRONMENT_ID);
}
