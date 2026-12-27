
import {
  signupUser,
  loginUser
} from "../services/authService.js";

// Register a new user
export async function signup(req, res, next) {
  try {
    const result = await signupUser({
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password
    });

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      ...result
    });
  } catch (error) {
    next(error);
  }
}

// Login an existing user
export async function login(req, res, next) {
  try {
    const result = await loginUser({
      email: req.body?.email,
      password: req.body?.password
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      ...result
    });
  } catch (error) {
    next(error);
  }
}

// Get currently authenticated user
export function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user
  });
}
