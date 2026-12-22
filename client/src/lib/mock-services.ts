import type {
  ApiFailure,
  ApiResponse,
  ApiSuccess,
  LoginInput,
  PublicUser,
  RegisterInput,
  Workspace,
  WorkspaceInput,
  WorkspaceListResponse,
} from "./contracts";
import { slugify } from "./utils";

const ownerId = "64a000000000000000000001";
const now = new Date().toISOString();
let idSequence = 10;

let workspaces: Workspace[] = [
  {
    _id: "64a000000000000000000101",
    name: "Northstar Studio",
    slug: "northstar-studio",
    description: "Product planning and team operations.",
    ownerId,
    createdAt: now,
    updatedAt: now,
    membershipRole: "owner",
  },
  {
    _id: "64a000000000000000000102",
    name: "Field Notes",
    slug: "field-notes",
    description: "Research, ideas, and the work behind them.",
    ownerId,
    createdAt: now,
    updatedAt: now,
    membershipRole: "admin",
  },
  {
    _id: "64a000000000000000000103",
    name: "Common Ground",
    slug: "common-ground",
    description: null,
    ownerId,
    createdAt: now,
    updatedAt: now,
    membershipRole: "member",
  },
];

function delay(milliseconds = 450) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function success<T>(data: T, message: string): ApiSuccess<T> {
  return { success: true, data, message };
}

function failure(code: string, message: string, fields?: Record<string, string>): ApiFailure {
  return { success: false, error: { code, message, ...(fields ? { fields } : {}) } };
}

function mockMode() {
  return new URLSearchParams(window.location.search).get("mock");
}

function makeId() {
  idSequence += 1;
  return `64a00000${idSequence.toString().padStart(16, "0")}`;
}

function createMockUser(name: string, email: string): PublicUser {
  const timestamp = new Date().toISOString();
  return {
    id: makeId(),
    name,
    email,
    avatarUrl: null,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export async function register(input: RegisterInput): Promise<ApiResponse<{ user: PublicUser; accessToken: string }>> {
  await delay(700);
  if (input.email.includes("taken")) {
    return failure("EMAIL_ALREADY_EXISTS", "An account already exists with that email.");
  }

  return success({ user: createMockUser(input.name, input.email), accessToken: "mock-only-not-a-jwt" }, "Registration successful");
}

export async function login(input: LoginInput): Promise<ApiResponse<{ user: PublicUser; accessToken: string }>> {
  await delay(700);
  if (input.email === "error@flowsync.test") {
    return failure("INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const name = input.email.split("@")[0]?.replace(/[._-]+/g, " ") || "FlowSync member";
  return success({ user: createMockUser(name, input.email), accessToken: "mock-only-not-a-jwt" }, "Login successful");
}

export async function listWorkspaces(): Promise<WorkspaceListResponse | ApiFailure> {
  await delay();
  if (mockMode() === "error") {
    return failure("SERVICE_UNAVAILABLE", "Workspaces could not be loaded. Please try again.");
  }

  const items = mockMode() === "empty" ? [] : workspaces;
  return success({ workspaces: items.map((workspace) => ({ ...workspace })) }, "Workspaces retrieved");
}

export async function createWorkspace(input: WorkspaceInput): Promise<ApiResponse<{ workspace: Workspace; membership: { role: "owner" } }>> {
  await delay(500);
  const slug = slugify(input.name);
  if (workspaces.some((workspace) => workspace.slug === slug)) {
    return failure("CONFLICT", "A workspace with a similar name already exists.", { name: "Choose a different workspace name." });
  }

  const timestamp = new Date().toISOString();
  const workspace: Workspace = {
    _id: makeId(),
    name: input.name.trim(),
    slug,
    description: input.description?.trim() || null,
    ownerId,
    createdAt: timestamp,
    updatedAt: timestamp,
    membershipRole: "owner",
  };
  workspaces = [workspace, ...workspaces];
  return success({ workspace, membership: { role: "owner" } }, "Workspace created");
}

export async function updateWorkspace(id: string, input: WorkspaceInput): Promise<ApiResponse<{ workspace: Workspace; membershipRole: "owner" }>> {
  await delay(500);
  const current = workspaces.find((workspace) => workspace._id === id);
  if (!current) {
    return failure("WORKSPACE_NOT_FOUND", "The workspace was not found.");
  }

  const slug = slugify(input.name);
  if (workspaces.some((workspace) => workspace._id !== id && workspace.slug === slug)) {
    return failure("CONFLICT", "A workspace with a similar name already exists.", { name: "Choose a different workspace name." });
  }

  const workspace: Workspace = {
    ...current,
    name: input.name.trim(),
    slug,
    description: input.description?.trim() || null,
    updatedAt: new Date().toISOString(),
  };
  workspaces = workspaces.map((item) => item._id === id ? workspace : item);
  return success({ workspace, membershipRole: "owner" }, "Workspace updated");
}

export function asError(response: ApiFailure): Error & { code: string; fields?: Record<string, string> } {
  return Object.assign(new Error(response.error.message), {
    code: response.error.code,
    fields: response.error.fields,
  });
}