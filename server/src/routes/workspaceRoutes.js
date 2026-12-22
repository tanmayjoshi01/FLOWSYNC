import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  createWorkspace,
  listWorkspaces,
  getWorkspace,
  updateWorkspace,
} from "../controllers/workspaceController.js";

const router = express.Router();

router.use(authenticate);
router.post("/", createWorkspace);
router.get("/", listWorkspaces);
router.get("/:workspaceId", getWorkspace);
router.patch("/:workspaceId", updateWorkspace);

export default router;
