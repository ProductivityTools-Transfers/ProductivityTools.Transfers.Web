export const ACCOUNT_TYPES = ["Income", "Proxy", "Cost", "Savings"] as const;
export type AccountType = typeof ACCOUNT_TYPES[number];
