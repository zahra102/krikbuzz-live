
import bcrypt from "bcryptjs";
import { prisma } from "../config/database.js";
import { signToken } from "../utils/jwt.js";

export async function signupUser({ name, email, password }) {
  const cleanName = name?.trim();
  const cleanEmail = email?.trim().toLowerCase();

  if (!cleanName || !cleanEmail || !password) {
    throw Object.assign(
      new Error("Name, email and password are required."),
      { status: 400 }
    );
  }

  if (cleanName.length < 2 || cleanName.length > 60) {
    throw Object.assign(
      new Error("Name must contain between 2 and 60 characters."),
      { status: 400 }
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw Object.assign(
      new Error("Please provide a valid email address."),
      { status: 400 }
    );
  }

  if (typeof password !== "string" || password.length < 8 || password.length > 72) {
    throw Object.assign(
      new Error("Password must contain between 8 and 72 characters."),
      { status: 400 }
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: cleanEmail }
  });

  if (existingUser) {
    throw Object.assign(
      new Error("An account with this email already exists."),
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      role: "FAN"
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true
    }
  });

  const token = signToken({
    id: user.id,
    role: user.role
  });

  return { user, token };
}

export async function loginUser({ email, password }) {
  const cleanEmail = email?.trim().toLowerCase();

  if (!cleanEmail || !password) {
    throw Object.assign(
      new Error("Email and password are required."),
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail }
  });

  if (!user) {
    throw Object.assign(
      new Error("Invalid email or password."),
      { status: 401 }
    );
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw Object.assign(
      new Error("Invalid email or password."),
      { status: 401 }
    );
  }

  const token = signToken({
    id: user.id,
    role: user.role
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt
    },
    token
  };
}
