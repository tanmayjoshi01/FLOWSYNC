export type ApiSuccess<T> = {
  success: true;
  data: T;
  message: string;
};

export type ApiFailure = {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Workspace = {
  _id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  membershipRole: "owner" | "admin" | "member" | "viewer";
};

export type WorkspaceRole = Workspace["membershipRole"];
export type WorkspaceRecord = Omit<Workspace, "membershipRole">;

export type WorkspaceMember = {
  memberId: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  };
  role: WorkspaceRole;
  joinedAt: string;
};

export type WorkspaceCreateResult = {
  workspace: WorkspaceRecord;
  membership: { role: WorkspaceRole };
};

export type WorkspaceDetailResult = {
  workspace: WorkspaceRecord;
  membershipRole: WorkspaceRole;
};

export type WorkspaceInput = {
  name: string;
  description?: string | null;
};

export type ProjectPriority = "low" | "medium" | "high";
export type ProjectStatus = "planning" | "in_progress" | "completed" | "on_hold";
export type ProjectArchiveFilter = "false" | "true";

export type Project = {
  _id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  priority: ProjectPriority;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  createdBy: string;
  ownerId: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProjectCreateInput = {
  name: string;
  description?: string | null;
  priority?: ProjectPriority;
  status?: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
};

export type ProjectUpdateInput = Partial<ProjectCreateInput>;

export type ProjectFilters = {
  search?: string;
  status?: ProjectStatus | "";
  priority?: ProjectPriority | "";
  archived: ProjectArchiveFilter;
};

export type ProjectDeleteResult = {
  projectId: string;
  deletedAt: string;
};