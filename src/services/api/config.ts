export const DEFAULT_API_BASE_URL = "http://localhost:8000/api/v1";
export const DEFAULT_API_TIMEOUT_MS = 5000;

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, "");
  }
  return DEFAULT_API_BASE_URL;
}
