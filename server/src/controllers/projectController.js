import mongoose from "mongoose";
import { z } from "zod";
import Project from "../models/Project.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const projectStatuses = ["planning", "in_progress", "completed", "on_hold"];
const projectPriorities = ["low", "medium", "high"];
const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
const projectFields = "workspaceId name description priority status startDate endDate ownerId createdBy isArchived createdAt updatedAt";

function isRealDateOnly(value) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const dateOnlyInput = z.string()
  .regex(dateOnlyPattern, "Use YYYY-MM-DD format")
  .refine(isRealDateOnly, "Enter a valid calendar date")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const nullableDateInput = z.union([dateOnlyInput, z.null()]).optional();
const statusInput = z.enum(projectStatuses);
const priorityInput = z.enum(projectPriorities);

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  priority: priorityInput.optional(),
  status: statusInput.optional(),
  startDate: nullableDateInput,
  endDate: nullableDateInput,
}).strict();

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  priority: priorityInput.optional(),
  status: statusInput.optional(),
  startDate: nullableDateInput,
  endDate: nullableDateInput,
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "At least one field is required",
});

const archiveProjectSchema = z.object({
  isArchived: z.boolean(),
}).strict();

const projectQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: statusInput.optional(),
  priority: priorityInput.optional(),
  archived: z.enum(["true", "false"]).transform((value) => value === "true").default("false"),
}).strict();

function validate(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      fields[issue.path[0] || "body"] = issue.message;
    }
    throw new AppError(422, "VALIDATION_ERROR", "The request contains invalid fields.", fields);
  }
  return result.data;
}

function requireProjectId(projectId) {
  if (!mongoose.isValidObjectId(projectId)) {
    throw new AppError(400, "INVALID_ID", "The project ID is invalid.");
  }
}

function assertDateRange(startDate, endDate) {
  if (startDate && endDate && endDate < startDate) {
    throw new AppError(422, "VALIDATION_ERROR", "The request contains invalid fields.", {
      endDate: "End date must be on or after the start date.",
    });
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findWorkspaceProject(workspaceId, projectId) {
  requireProjectId(projectId);

  const project = await Project.findOne({
    _id: projectId,
    workspaceId,
    isDeleted: false,
  }).select(projectFields).lean();

  if (!project) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "The project was not found in this workspace.");
  }

  return project;
}

function projectResponse(project) {
  return project;
}

export const listProjects = asyncHandler(async (req, res) => {
  const query = validate(projectQuerySchema, req.query);
  const filter = {
    workspaceId: req.workspace._id,
    isDeleted: false,
    isArchived: query.archived,
  };

  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.q) {
    const searchExpression = new RegExp(escapeRegex(query.q), "i");
    filter.$or = [
      { name: searchExpression },
      { description: searchExpression },
    ];
  }

  const projects = await Project.find(filter)
    .select(projectFields)
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: { projects },
    message: "Projects retrieved",
  });
});

export const createProject = asyncHandler(async (req, res) => {
  const input = validate(createProjectSchema, req.body);
  assertDateRange(input.startDate, input.endDate);

  const [project] = await Project.create([{
    ...input,
    workspaceId: req.workspace._id,
    ownerId: req.user._id,
    createdBy: req.user._id,
  }]);

  res.status(201).json({
    success: true,
    data: { project: projectResponse(project.toJSON()) },
    message: "Project created",
  });
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await findWorkspaceProject(req.workspace._id, req.params.projectId);

  res.status(200).json({
    success: true,
    data: { project },
    message: "Project retrieved",
  });
});

export const updateProject = asyncHandler(async (req, res) => {
  const input = validate(updateProjectSchema, req.body);
  const existing = await findWorkspaceProject(req.workspace._id, req.params.projectId);

  if (existing.isArchived) {
    throw new AppError(409, "PROJECT_ARCHIVED", "Unarchive this project before editing it.");
  }

  const startDate = input.startDate === undefined ? existing.startDate : input.startDate;
  const endDate = input.endDate === undefined ? existing.endDate : input.endDate;
  assertDateRange(startDate, endDate);

  const updated = await Project.findOneAndUpdate(
    {
      _id: existing._id,
      workspaceId: req.workspace._id,
      isDeleted: false,
      isArchived: false,
    },
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).select(projectFields).lean();

  if (!updated) {
    throw new AppError(409, "PROJECT_CHANGED", "The project changed while this update was being applied.");
  }

  res.status(200).json({
    success: true,
    data: { project: updated },
    message: "Project updated",
  });
});

export const archiveProject = asyncHandler(async (req, res) => {
  const input = validate(archiveProjectSchema, req.body);
  const project = await findWorkspaceProject(req.workspace._id, req.params.projectId);

  const updated = await Project.findOneAndUpdate(
    { _id: project._id, workspaceId: req.workspace._id, isDeleted: false },
    { $set: { isArchived: input.isArchived } },
    { returnDocument: "after", runValidators: true },
  ).select(projectFields).lean();

  if (!updated) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "The project was not found in this workspace.");
  }

  res.status(200).json({
    success: true,
    data: { project: updated },
    message: input.isArchived ? "Project archived" : "Project unarchived",
  });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const project = await findWorkspaceProject(req.workspace._id, req.params.projectId);
  const deletedAt = new Date();

  const updated = await Project.findOneAndUpdate(
    { _id: project._id, workspaceId: req.workspace._id, isDeleted: false },
    { $set: { isDeleted: true, deletedAt } },
    { returnDocument: "after", runValidators: true },
  ).select("_id deletedAt").lean();

  if (!updated) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "The project was not found in this workspace.");
  }

  res.status(200).json({
    success: true,
    data: { projectId: updated._id.toString(), deletedAt: updated.deletedAt },
    message: "Project deleted",
  });
});
