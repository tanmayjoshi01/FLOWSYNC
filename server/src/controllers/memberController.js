import { z } from "zod";
import User from "../models/User.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const memberRoleSchema = z.enum(["admin", "member", "viewer"]);

const addMemberSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  role: memberRoleSchema,
}).strict();

const updateMemberSchema = z.object({
  role: memberRoleSchema,
}).strict();

function validate(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      fields[issue.path[0] || "body"] = issue.message;
    }
    throw new AppError(422, "VALIDATION_ERROR", "The request contains invalid fields.", fields);
  }
  return result.data;
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function memberResponse(membership, user) {
  return {
    memberId: membership._id.toString(),
    role: membership.role,
    joinedAt: membership.joinedAt,
    user: publicUser(user),
  };
}

function validateMemberId(memberId) {
  if (!/^[a-f\d]{24}$/i.test(memberId)) {
    throw new AppError(400, "INVALID_ID", "The membership ID is invalid.");
  }
}

function assertRoleAssignable(requesterRole, targetRole) {
  if (targetRole === "owner") {
    throw new AppError(403, "OWNER_ROLE_PROTECTED", "Owner membership cannot be assigned through member management.");
  }

  if (requesterRole === "admin" && targetRole === "admin") {
    throw new AppError(403, "ROLE_ESCALATION_DENIED", "Admins can assign only Member or Viewer roles.");
  }
}

function assertTargetManageable(requesterRole, membership, ownerId) {
  const memberUserId = membership.userId?._id ?? membership.userId;
  if (membership.role === "owner" || memberUserId.toString() === ownerId.toString()) {
    throw new AppError(403, "OWNER_ROLE_PROTECTED", "Owner membership cannot be modified or removed.");
  }

  if (requesterRole === "admin" && membership.role !== "member" && membership.role !== "viewer") {
    throw new AppError(403, "ROLE_ESCALATION_DENIED", "Admins can manage only Member or Viewer memberships.");
  }
}

async function findTargetMembership(workspaceId, memberId) {
  validateMemberId(memberId);

  const membership = await WorkspaceMember.findOne({
    _id: memberId,
    workspaceId,
  }).lean();

  if (!membership) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "The workspace member was not found.");
  }

  return membership;
}

export const listWorkspaceMembers = asyncHandler(async (req, res) => {
  const memberships = await WorkspaceMember.find({ workspaceId: req.workspace._id })
    .sort({ joinedAt: 1, _id: 1 })
    .populate({
      path: "userId",
      match: { isActive: true },
      select: "name email avatarUrl isActive createdAt updatedAt",
    })
    .lean();

  const members = memberships
    .filter((membership) => membership.userId)
    .map((membership) => memberResponse(membership, membership.userId));

  res.status(200).json({
    success: true,
    data: { members },
    message: "Workspace members retrieved",
  });
});

export const addWorkspaceMember = asyncHandler(async (req, res) => {
  const input = validate(addMemberSchema, req.body);
  assertRoleAssignable(req.workspaceMembership.role, input.role);

  const user = await User.findOne({ email: input.email, isActive: true })
    .select("name email avatarUrl isActive createdAt updatedAt")
    .lean();

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "An active registered user with that email was not found.");
  }

  let membership;
  try {
    membership = await WorkspaceMember.create({
      workspaceId: req.workspace._id,
      userId: user._id,
      role: input.role,
      invitedBy: req.user._id,
    });
  } catch (error) {
    if (error?.name === "MongoServerError" && error?.code === 11000) {
      throw new AppError(409, "MEMBERSHIP_ALREADY_EXISTS", "The user is already a member of this workspace.");
    }
    throw error;
  }

  res.status(201).json({
    success: true,
    data: { member: memberResponse(membership, user) },
    message: "Workspace member added",
  });
});

export const updateWorkspaceMemberRole = asyncHandler(async (req, res) => {
  const input = validate(updateMemberSchema, req.body);
  const membership = await findTargetMembership(req.workspace._id, req.params.memberId);

  assertTargetManageable(req.workspaceMembership.role, membership, req.workspace.ownerId);
  assertRoleAssignable(req.workspaceMembership.role, input.role);

  const updated = await WorkspaceMember.findOneAndUpdate(
    { _id: membership._id, workspaceId: req.workspace._id, role: membership.role },
    { $set: { role: input.role } },
    { returnDocument: "after", runValidators: true },
  ).populate({
    path: "userId",
    match: { isActive: true },
    select: "name email avatarUrl isActive createdAt updatedAt",
  });

  if (!updated?.userId) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "The workspace member was not found.");
  }

  res.status(200).json({
    success: true,
    data: { member: memberResponse(updated, updated.userId) },
    message: "Workspace member role updated",
  });
});

export const removeWorkspaceMember = asyncHandler(async (req, res) => {
  const membership = await findTargetMembership(req.workspace._id, req.params.memberId);
  assertTargetManageable(req.workspaceMembership.role, membership, req.workspace.ownerId);

  const removed = await WorkspaceMember.findOneAndDelete({
    _id: membership._id,
    workspaceId: req.workspace._id,
    role: membership.role,
  }).lean();

  if (!removed) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "The workspace member was not found.");
  }

  res.status(200).json({
    success: true,
    data: {
      memberId: removed._id.toString(),
      userId: removed.userId.toString(),
    },
    message: "Workspace member removed",
  });
});
