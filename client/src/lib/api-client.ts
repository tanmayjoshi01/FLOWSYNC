import type {
  ApiFailure,
  LoginInput,
  Project,
  ProjectFilters,
  ProjectCreateInput,
  ProjectUpdateInput,
  ProjectDeleteResult,
  PublicUser,
  RegisterInput,
  Workspace,
  WorkspaceCreateResult,
  WorkspaceDetailResult,
  WorkspaceInput,
  WorkspaceMember,
  WorkspaceRole,
} from "./contracts";

const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:5001/api/v1").replace(/\/+$/, "");
const requestTimeoutMs = 15_000;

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

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), requestTimeoutMs);
  let response: Response;
  let responseText: string;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...options, headers, signal: controller.signal });
    responseText = await response.text();
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError("The FlowSync API did not respond in time. Please try again.", 0, "REQUEST_TIMEOUT");
    }
    throw new ApiError("Unable to reach the FlowSync API. Check that the backend is running and try again.", 0, "NETWORK_ERROR");
  } finally {
    window.clearTimeout(timeoutId);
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

export const teamApi = {
  list(workspaceId: string) {
    return request<{ members: WorkspaceMember[] }>(`/workspaces/${encodeURIComponent(workspaceId)}/members`);
  },
  add(workspaceId: string, email: string, role: Exclude<WorkspaceRole, "owner">) {
    return request<{ member: WorkspaceMember }>(`/workspaces/${encodeURIComponent(workspaceId)}/members`, {
      method: "POST",
      body: jsonBody({ email, role }),
    });
  },
  updateRole(workspaceId: string, memberId: string, role: Exclude<WorkspaceRole, "owner">) {
    return request<{ member: WorkspaceMember }>(
      `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`,
      { method: "PATCH", body: jsonBody({ role }) },
    );
  },
  remove(workspaceId: string, memberId: string) {
    return request<null>(
      `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`,
      { method: "DELETE" },
    );
  },
};

function normalizeDateOnly(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const datePart = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : null;
}

function normalizeProject(value: unknown): Project {
  if (!isRecord(value)) throw new ApiError("The server returned an invalid project.", 0, "INVALID_RESPONSE");
  return {
    _id: String(value._id ?? ""),
    workspaceId: String(value.workspaceId ?? ""),
    name: String(value.name ?? ""),
    description: typeof value.description === "string" ? value.description : null,
    priority: value.priority as Project["priority"],
    status: value.status as Project["status"],
    startDate: normalizeDateOnly(value.startDate),
    endDate: normalizeDateOnly(value.endDate),
    createdBy: String(value.createdBy ?? ""),
    ownerId: String(value.ownerId ?? ""),
    isArchived: Boolean(value.isArchived),
    createdAt: String(value.createdAt ?? ""),
    updatedAt: String(value.updatedAt ?? ""),
  } as Project;
}

export const projectApi = {
  list(workspaceId: string, filters: ProjectFilters) {
    const query = new URLSearchParams();
    const search = filters.search?.trim();
    if (search) query.set("q", search);
    if (filters.status) query.set("status", filters.status);
    if (filters.priority) query.set("priority", filters.priority);
    query.set("archived", filters.archived);
    const suffix = query.size ? `?${query.toString()}` : "";
    return request<{ projects: unknown[] }>(`/workspaces/${encodeURIComponent(workspaceId)}/projects${suffix}`)
      .then((response) => ({ projects: response.projects.map(normalizeProject) }));
  },
  get(workspaceId: string, projectId: string) {
    return request<{ project: unknown }>(`/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`)
      .then((response) => ({ project: normalizeProject(response.project) }));
  },
  create(workspaceId: string, input: ProjectCreateInput) {
    return request<{ project: unknown }>(`/workspaces/${encodeURIComponent(workspaceId)}/projects`, {
      method: "POST",
      body: jsonBody(input),
    }).then((response) => ({ project: normalizeProject(response.project) }));
  },
  update(workspaceId: string, projectId: string, input: ProjectUpdateInput) {
    return request<{ project: unknown }>(
      `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
      { method: "PATCH", body: jsonBody(input) },
    ).then((response) => ({ project: normalizeProject(response.project) }));
  },
  setArchived(workspaceId: string, projectId: string, isArchived: boolean) {
    return request<{ project: unknown }>(
      `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/archive`,
      { method: "PATCH", body: jsonBody({ isArchived }) },
    ).then((response) => ({ project: normalizeProject(response.project) }));
  },
  remove(workspaceId: string, projectId: string) {
    return request<ProjectDeleteResult>(
      `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
      { method: "DELETE" },
    );
  },
};

export function withMembershipRole(workspace: Omit<Workspace, "membershipRole">, membershipRole: WorkspaceRole): Workspace {
  return { ...workspace, membershipRole };
}
