import mongoose from "mongoose";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const loadWorkspaceAccess = asyncHandler(async (req, res, next) => {
  const { workspaceId } = req.params;

  if (!mongoose.isValidObjectId(workspaceId)) {
    throw new AppError(400, "INVALID_ID", "The workspace ID is invalid.");
  }

  const workspace = await Workspace.findOne({ _id: workspaceId, isDeleted: false }).lean();
  if (!workspace) {
    throw new AppError(404, "WORKSPACE_NOT_FOUND", "The workspace was not found.");
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId: workspace._id,
    userId: req.user._id,
  }).lean();

  if (!membership) {
    throw new AppError(403, "WORKSPACE_ACCESS_DENIED", "You do not have access to this workspace.");
  }

  req.workspace = workspace;
  req.workspaceMembership = membership;
  next();
});

export function requireWorkspaceRole(...allowedRoles) {
  return function workspaceRoleGuard(req, res, next) {
    if (!req.workspaceMembership || !allowedRoles.includes(req.workspaceMembership.role)) {
      next(new AppError(403, "FORBIDDEN", "You do not have permission to perform this action."));
      return;
    }

    next();
  };
}
