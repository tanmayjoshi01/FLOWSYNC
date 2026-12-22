import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Workspace name is required"],
    trim: true,
    minlength: [2, "Workspace name must be at least 2 characters"],
    maxlength: [100, "Workspace name must be at most 100 characters"],
  },
  slug: {
    type: String,
    required: [true, "Workspace slug is required"],
    lowercase: true,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, "Description must be at most 500 characters"],
    default: null,
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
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

workspaceSchema.index({ slug: 1 }, { unique: true });
workspaceSchema.index({ ownerId: 1 });

workspaceSchema.set("toJSON", {
  transform(doc, ret) {
    delete ret.__v;
    delete ret.isDeleted;
    delete ret.deletedAt;
    return ret;
  },
});

export default mongoose.model("Workspace", workspaceSchema);
