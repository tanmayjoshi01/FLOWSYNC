import mongoose from "mongoose";

const projectSchema = new mongoose.Schema({
  workspaceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Workspace",
    required: true,
  },
  name: {
    type: String,
    required: [true, "Project name is required"],
    trim: true,
    minlength: [2, "Project name must be at least 2 characters"],
    maxlength: [120, "Project name must be at most 120 characters"],
  },
  description: {
    type: String,
    trim: true,
    maxlength: [2000, "Project description must be at most 2000 characters"],
    default: null,
  },
  priority: {
    type: String,
    enum: ["low", "medium", "high"],
    default: "medium",
    required: true,
  },
  status: {
    type: String,
    enum: ["planning", "in_progress", "completed", "on_hold"],
    default: "planning",
    required: true,
  },
  startDate: {
    type: Date,
    default: null,
  },
  endDate: {
    type: Date,
    default: null,
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  isArchived: {
    type: Boolean,
    default: false,
  },
  isDeleted: {
    type: Boolean,
    default: false,
  },
  deletedAt: {
    type: Date,
    default: null,
  },
}, { timestamps: true });

projectSchema.pre("validate", function validateDateRange() {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate("endDate", "End date must be on or after the start date.");
  }
});

projectSchema.index({ workspaceId: 1, isDeleted: 1, isArchived: 1, createdAt: -1 });
projectSchema.index({ workspaceId: 1, status: 1, isDeleted: 1, isArchived: 1 });
projectSchema.index({ workspaceId: 1, priority: 1, isDeleted: 1, isArchived: 1 });
projectSchema.index({ ownerId: 1, workspaceId: 1 });

projectSchema.set("toJSON", {
  transform(doc, ret) {
    delete ret.__v;
    delete ret.isDeleted;
    delete ret.deletedAt;
    return ret;
  },
});

export default mongoose.model("Project", projectSchema);
