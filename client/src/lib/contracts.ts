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