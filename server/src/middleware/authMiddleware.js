
import { verifyToken } from "../utils/jwt.js";
import { prisma } from "../config/database.js";

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required. Please log in."
      });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        error: "Invalid authentication token."
      });
    }

    const decoded = verifyToken(token);

    if (!decoded?.id) {
      return res.status(401).json({
        error: "Invalid authentication token."
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    if (!user) {
      return res.status(401).json({
        error: "User account no longer exists."
      });
    }

    req.user = user;

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        error: "Your session is invalid or expired. Please log in again."
      });
    }

    next(error);
  }
}
