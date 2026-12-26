export type ApiErrorCode = "NETWORK_ERROR" | "TIMEOUT" | "HTTP_ERROR" | "INVALID_JSON";

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly serverErrorCode?: string;
  readonly requestId?: string;

  constructor(
    code: ApiErrorCode,
    message: string,
    options?: { status?: number; serverErrorCode?: string; requestId?: string },
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = options?.status;
    this.serverErrorCode = options?.serverErrorCode;
    this.requestId = options?.requestId;
  }
}
