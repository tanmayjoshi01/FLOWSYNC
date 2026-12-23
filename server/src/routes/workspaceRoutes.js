import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { loadWorkspaceAccess, requireWorkspaceRole } from "../middleware/workspaceAccess.js";
import {
  createWorkspace,
  listWorkspaces,
  getWorkspace,
  updateWorkspace,
} from "../controllers/workspaceController.js";
import {
  addWorkspaceMember,
  listWorkspaceMembers,
  removeWorkspaceMember,
  updateWorkspaceMemberRole,
} from "../controllers/memberController.js";
import {
  archiveProject,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "../controllers/projectController.js";

const router = express.Router();

router.use(authenticate);
router.post("/", createWorkspace);
router.get("/", listWorkspaces);
router.use("/:workspaceId", loadWorkspaceAccess);
router.get("/:workspaceId", getWorkspace);
router.patch("/:workspaceId", requireWorkspaceRole("owner"), updateWorkspace);

router.get("/:workspaceId/members", requireWorkspaceRole("owner", "admin"), listWorkspaceMembers);
router.post("/:workspaceId/members", requireWorkspaceRole("owner", "admin"), addWorkspaceMember);
router.patch("/:workspaceId/members/:memberId", requireWorkspaceRole("owner", "admin"), updateWorkspaceMemberRole);
router.delete("/:workspaceId/members/:memberId", requireWorkspaceRole("owner", "admin"), removeWorkspaceMember);

router.get("/:workspaceId/projects", listProjects);
router.post("/:workspaceId/projects", requireWorkspaceRole("owner", "admin", "member"), createProject);
router.get("/:workspaceId/projects/:projectId", getProject);
router.patch("/:workspaceId/projects/:projectId", requireWorkspaceRole("owner", "admin", "member"), updateProject);
router.patch("/:workspaceId/projects/:projectId/archive", requireWorkspaceRole("owner", "admin"), archiveProject);
router.delete("/:workspaceId/projects/:projectId", requireWorkspaceRole("owner", "admin"), deleteProject);

export default router;
