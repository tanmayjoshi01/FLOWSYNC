import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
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

function createAccessToken(user) {
  if (!process.env.JWT_ACCESS_SECRET) {
    throw new Error("JWT_ACCESS_SECRET is required");
  }

  return jwt.sign(
    { email: user.email },
    process.env.JWT_ACCESS_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "24h",
    },
  );
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || null,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const register = asyncHandler(async (req, res) => {
  const input = validate(registerSchema, req.body);

  const existingUser = await User.findOne({ email: input.email }).lean();
  if (existingUser) {
    throw new AppError(409, "EMAIL_ALREADY_EXISTS", "An account already exists with that email.");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  const token = createAccessToken(user);

  res.status(201).json({
    success: true,
    data: {
      user: publicUser(user),
      accessToken: token,
    },
    message: "Registration successful",
  });
});

export const login = asyncHandler(async (req, res) => {
  const input = validate(loginSchema, req.body);

  const user = await User.findOne({ email: input.email }).select("+passwordHash");

  if (!user || !user.isActive) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const token = createAccessToken(user);

  res.status(200).json({
    success: true,
    data: {
      user: publicUser(user),
      accessToken: token,
    },
    message: "Login successful",
  });
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: {
        id: req.user._id.toString(),
        name: req.user.name,
        email: req.user.email,
        avatarUrl: req.user.avatarUrl || null,
        isActive: req.user.isActive,
        createdAt: req.user.createdAt,
        updatedAt: req.user.updatedAt,
      },
    },
    message: "Current user",
  });
});

export const logout = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: null,
    message: "Logout successful. Discard the access token.",
  });
});
