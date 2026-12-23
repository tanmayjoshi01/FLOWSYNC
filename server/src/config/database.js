import mongoose from "mongoose";
import User from "../models/User.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import Project from "../models/Project.js";

export default async function connectDatabase(mongoUri = process.env.MONGODB_URI) {

  if (!mongoUri) {
    throw new Error("MONGODB_URI is required");
  }

  mongoose.set("autoIndex", false);
  mongoose.set("strictQuery", true);
  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");
}

export async function initializeModelIndexes() {
  await Promise.all([
    User.createIndexes(),
    Workspace.createIndexes(),
    WorkspaceMember.createIndexes(),
    Project.createIndexes(),
  ]);
}
