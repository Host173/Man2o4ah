/**
 * Every code in backend/src/common/errors/error-codes.ts, plus two client-only codes.
 * error-codes.test.ts fails when the backend list changes without this one.
 */
export const ErrorCode = {
  ValidationFailed: 'VALIDATION_FAILED',
  NotAuthenticated: 'NOT_AUTHENTICATED',
  TokenExpired: 'TOKEN_EXPIRED',
  SessionExpired: 'SESSION_EXPIRED',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  AccountLocked: 'ACCOUNT_LOCKED',
  AccountSuspended: 'ACCOUNT_SUSPENDED',
  PasswordChangeRequired: 'PASSWORD_CHANGE_REQUIRED',
  ForbiddenRole: 'FORBIDDEN_ROLE',
  NotFound: 'NOT_FOUND',
  EmailTaken: 'EMAIL_TAKEN',
  EmailNotVerified: 'EMAIL_NOT_VERIFIED',
  InvalidVerificationLink: 'INVALID_VERIFICATION_LINK',
  SeatsUnavailable: 'SEATS_UNAVAILABLE',
  RoomsUnavailable: 'ROOMS_UNAVAILABLE',
  CapacityBelowReserved: 'CAPACITY_BELOW_RESERVED',
  ConcurrentChange: 'CONCURRENT_CHANGE',
  AvailabilityHasReservations: 'AVAILABILITY_HAS_RESERVATIONS',
  RoomHasReservations: 'ROOM_HAS_RESERVATIONS',
  RoomWasReserved: 'ROOM_WAS_RESERVED',
  OverlapsReservationOrBlock: 'OVERLAPS_RESERVATION_OR_BLOCK',
  HoldExpired: 'HOLD_EXPIRED',
  InvalidStatusTransition: 'INVALID_STATUS_TRANSITION',
  PoliciesNotAccepted: 'POLICIES_NOT_ACCEPTED',
  BadSignature: 'BAD_SIGNATURE',
  UnsupportedCurrency: 'UNSUPPORTED_CURRENCY',
  RatesUnavailable: 'RATES_UNAVAILABLE',
  AlreadyReported: 'ALREADY_REPORTED',
  AlreadyReviewed: 'ALREADY_REVIEWED',
  ActiveBookingsExist: 'ACTIVE_BOOKINGS_EXIST',
  LimitExceeded: 'LIMIT_EXCEEDED',
  InventoryCorrupted: 'INVENTORY_CORRUPTED',
  Conflict: 'CONFLICT',
  RequestFailed: 'REQUEST_FAILED',
  InternalError: 'INTERNAL_ERROR',
  // Client-only: fetch threw or timed out.
  NetworkError: 'NETWORK_ERROR',
  // Client-only: a non-2xx response without our error shape (e.g. an HTML 502 from a proxy).
  UnknownError: 'UNKNOWN_ERROR',
} as const;
export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];

export type ErrorDetail = { field: string; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function detailsOf(value: unknown): ErrorDetail[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (d): d is ErrorDetail =>
      isRecord(d) &&
      typeof d.field === 'string' &&
      typeof d.message === 'string',
  );
}

/** Every failed backend call becomes one of these (api-contract.md §3). */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly statusCode: number;
  readonly code: ErrorCodeValue | (string & {});
  readonly details: ErrorDetail[];
  readonly path?: string;

  constructor(init: {
    statusCode: number;
    code: ErrorCodeValue | (string & {});
    message: string;
    details?: ErrorDetail[];
    path?: string;
    cause?: unknown;
  }) {
    super(
      init.message,
      init.cause === undefined ? undefined : { cause: init.cause },
    );
    this.statusCode = init.statusCode;
    this.code = init.code;
    this.details = init.details ?? [];
    this.path = init.path;
  }

  /** Reads our error body from a non-2xx response. Never throws. */
  static async from(res: Response): Promise<ApiError> {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (
      isRecord(body) &&
      typeof body.code === 'string' &&
      typeof body.message === 'string'
    ) {
      return new ApiError({
        statusCode: res.status,
        code: body.code,
        message: body.message,
        details: detailsOf(body.details),
        path: typeof body.path === 'string' ? body.path : undefined,
      });
    }
    return new ApiError({
      statusCode: res.status,
      code: ErrorCode.UnknownError,
      message: `Unexpected response (${res.status})`,
    });
  }

  static network(cause: unknown): ApiError {
    return new ApiError({
      statusCode: 0,
      code: ErrorCode.NetworkError,
      message: 'Could not reach the server',
      cause,
    });
  }

  /** The first message per field, for forms (GEN-02). */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const d of this.details)
      if (!(d.field in out)) out[d.field] = d.message;
    return out;
  }
}

export function isApiError(
  e: unknown,
  code?: ErrorCodeValue | (string & {}),
): e is ApiError {
  return e instanceof ApiError && (code === undefined || e.code === code);
}
