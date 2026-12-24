export interface PublicUser {
  readonly id: string;
  readonly email: string;
}

export interface LoginResponse {
  readonly accessToken: string;
  readonly tokenType: "bearer";
  readonly expiresIn: number;
  readonly user: PublicUser;
}

export class ApiError extends Error {
  public readonly status: number;

  public constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPublicUser(value: unknown): value is PublicUser {
  return isRecord(value) && typeof value.id === "string" && typeof value.email === "string";
}

function isLoginResponse(value: unknown): value is LoginResponse {
  return (
    isRecord(value) &&
    typeof value.accessToken === "string" &&
    value.tokenType === "bearer" &&
    typeof value.expiresIn === "number" &&
    isPublicUser(value.user)
  );
}

async function postJson<T>(path: string, body: unknown, isResult: (value: unknown) => value is T): Promise<T> {
  const response = await fetch(path, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(data) && typeof data.message === "string" ? data.message : "Request failed";
    throw new ApiError(response.status, message);
  }
  if (!isResult(data)) {
    throw new ApiError(response.status, "Unexpected response from the server");
  }
  return data;
}

export async function registerUser(email: string, password: string): Promise<PublicUser> {
  return postJson("/api/auth/register", { email, password }, isPublicUser);
}

export async function loginUser(email: string, password: string): Promise<LoginResponse> {
  return postJson("/api/auth/login", { email, password }, isLoginResponse);
}
