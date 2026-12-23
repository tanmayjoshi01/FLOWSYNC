import mongoose from "mongoose";
import { z } from "zod";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
});

const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "At least one field is required",
});

function validate(schema, body) {
  const result = schema.safeParse(body);

  if (!result.success) {
    const fields = {};

    for (const issue of result.error.issues) {
      const field = issue.path[0] || "body";
      fields[field] = issue.message;
    }

    throw new AppError(422, "VALIDATION_ERROR", "The request contains invalid fields.", fields);
  }

  return result.data;
}

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function requireObjectId(value) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(400, "INVALID_ID", "The workspace ID is invalid.");
  }
}

async function findMembership(workspaceId, userId) {
  return WorkspaceMember.findOne({ workspaceId, userId }).lean();
}

async function findVisibleWorkspace(workspaceId, userId) {
  requireObjectId(workspaceId);

  const membership = await findMembership(workspaceId, userId);
  if (!membership) {
    throw new AppError(403, "WORKSPACE_ACCESS_DENIED", "You do not have access to this workspace.");
  }

  const workspace = await Workspace.findOne({ _id: workspaceId, isDeleted: false }).lean();
  if (!workspace) {
    throw new AppError(404, "WORKSPACE_NOT_FOUND", "The workspace was not found.");
  }

  return { workspace, membership };
}

export const createWorkspace = asyncHandler(async (req, res) => {
  const input = validate(createWorkspaceSchema, req.body);
  const slug = input.slug || slugify(input.name);

  if (!slug) {
    throw new AppError(422, "VALIDATION_ERROR", "A valid workspace slug is required.", {
      slug: "A valid workspace slug is required",
    });
  }

  let workspace;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      [workspace] = await Workspace.create([{
        name: input.name,
        slug,
        description: input.description ?? null,
        ownerId: req.user._id,
      }], { session });

      await WorkspaceMember.create([{
        workspaceId: workspace._id,
        userId: req.user._id,
        role: "owner",
        invitedBy: req.user._id,
      }], { session });
    });
  } finally {
    await session.endSession();
  }

  res.status(201).json({
    success: true,
    data: {
      workspace: workspace.toJSON(),
      membership: {
        role: "owner",
      },
    },
    message: "Workspace created",
  });
});

export const listWorkspaces = asyncHandler(async (req, res) => {
  const memberships = await WorkspaceMember.find({ userId: req.user._id })
    .populate({
      path: "workspaceId",
      match: { isDeleted: false },
      select: "name slug description ownerId createdAt updatedAt",
    })
    .lean();

  const workspaces = memberships
    .filter((membership) => membership.workspaceId)
    .map((membership) => ({
      ...membership.workspaceId,
      membershipRole: membership.role,
    }));

  res.status(200).json({
    success: true,
    data: {
      workspaces,
    },
    message: "Workspaces retrieved",
  });
});

export const getWorkspace = asyncHandler(async (req, res) => {
  const { workspace, membership } = await findVisibleWorkspace(req.params.workspaceId, req.user._id);

  res.status(200).json({
    success: true,
    data: {
      workspace,
      membershipRole: membership.role,
    },
    message: "Workspace retrieved",
  });
});

export const updateWorkspace = asyncHandler(async (req, res) => {
  const input = validate(updateWorkspaceSchema, req.body);
  const { workspace, membership } = await findVisibleWorkspace(req.params.workspaceId, req.user._id);

  if (membership.role !== "owner") {
    throw new AppError(403, "FORBIDDEN", "Only the workspace Owner can edit this workspace.");
  }

  const updated = await Workspace.findOneAndUpdate(
    { _id: workspace._id, isDeleted: false },
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!updated) {
    throw new AppError(404, "WORKSPACE_NOT_FOUND", "The workspace was not found.");
  }

  res.status(200).json({
    success: true,
    data: {
      workspace: updated,
      membershipRole: "owner",
    },
    message: "Workspace updated",
  });
});
