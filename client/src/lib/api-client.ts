import type {
  ApiFailure,
  LoginInput,
  PublicUser,
  RegisterInput,
  Workspace,
  WorkspaceCreateResult,
  WorkspaceDetailResult,
  WorkspaceInput,
  WorkspaceRole,
} from "./contracts";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:5001/api/v1").replace(/\/+$/, "");

let accessToken: string | null = null;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(message: string, status: number, code: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function failureFrom(value: unknown): ApiFailure["error"] | null {
  if (!isRecord(value) || value.success !== false || !isRecord(value.error)) return null;
  const { code, message, fields } = value.error;
  if (typeof code !== "string" || typeof message !== "string") return null;

  const validFields = isRecord(fields)
    ? Object.fromEntries(Object.entries(fields).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
    : undefined;

  return { code, message, ...(validFields ? { fields: validFields } : {}) };
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...options, headers });
  } catch {
    throw new ApiError("Unable to reach the FlowSync API. Check that the backend is running and try again.", 0, "NETWORK_ERROR");
  }

  let responseText: string;
  try {
    responseText = await response.text();
  } catch {
    throw new ApiError("The connection to the FlowSync API was interrupted. Please try again.", 0, "NETWORK_ERROR");
  }
  let payload: unknown;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      if (!response.ok) {
        throw new ApiError(`The request failed with status ${response.status}.`, response.status, "HTTP_ERROR");
      }
      throw new ApiError("The server returned an invalid response.", response.status, "INVALID_RESPONSE");
    }
  }

  const failure = failureFrom(payload);
  if (!response.ok || failure) {
    throw new ApiError(
      failure?.message ?? `The request failed with status ${response.status}.`,
      response.status,
      failure?.code ?? "HTTP_ERROR",
      failure?.fields,
    );
  }

  if (!isRecord(payload) || payload.success !== true || !("data" in payload) || typeof payload.message !== "string") {
    throw new ApiError("The server returned an invalid response.", response.status, "INVALID_RESPONSE");
  }

  return payload.data as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

export const authApi = {
  register(input: RegisterInput) {
    return request<{ user: PublicUser; accessToken: string }>("/auth/register", {
      method: "POST",
      body: jsonBody(input),
    });
  },
  login(input: LoginInput) {
    return request<{ user: PublicUser; accessToken: string }>("/auth/login", {
      method: "POST",
      body: jsonBody(input),
    });
  },
  currentUser() {
    return request<{ user: PublicUser }>("/auth/me");
  },
  logout() {
    return request<null>("/auth/logout", { method: "POST" });
  },
};

export const workspaceApi = {
  list() {
    return request<{ workspaces: Workspace[] }>("/workspaces");
  },
  get(workspaceId: string) {
    return request<WorkspaceDetailResult>(`/workspaces/${encodeURIComponent(workspaceId)}`);
  },
  create(input: WorkspaceInput) {
    return request<WorkspaceCreateResult>("/workspaces", {
      method: "POST",
      body: jsonBody(input),
    });
  },
  update(workspaceId: string, input: WorkspaceInput) {
    return request<WorkspaceDetailResult>(`/workspaces/${encodeURIComponent(workspaceId)}`, {
      method: "PATCH",
      body: jsonBody(input),
    });
  },
};

export function withMembershipRole(workspace: Omit<Workspace, "membershipRole">, membershipRole: WorkspaceRole): Workspace {
  return { ...workspace, membershipRole };
}
