import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const authenticate = asyncHandler(async (req, res, next) => {
  const authorization = req.header("Authorization");

  if (!authorization?.startsWith("Bearer ")) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
  }

  const token = authorization.slice("Bearer ".length);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch (error) {
    throw new AppError(401, "INVALID_TOKEN", "Authentication token is missing or invalid.");
  }

  const user = await User.findById(payload.sub).lean();

  if (!user || !user.isActive) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
  }

  req.user = user;
  next();
});
