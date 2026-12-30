const express = require("express");
const { z } = require("zod");
const { UserRole } = require("@prisma/client");

const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");
const validateBody = require("../middleware/validateBody");
const { authorizeRoles } = require("../middleware/auth.middleware");

const router = express.Router({ mergeParams: true });

const commentSchema = z.object({
  content: z.string().trim().min(1).max(1000)
});

function canAccessRequest(request, user) {
  if (user.role === UserRole.ADMIN) return true;

  if (user.role === UserRole.REQUESTER) {
    return request.requesterId === user.userId;
  }

  if (user.role === UserRole.TECHNICIAN) {
    return request.assignedToId === user.userId;
  }

  return false;
}

// GET COMMENTS
router.get("/", asyncHandler(async (req, res) => {
  const requestId = Number(req.params.requestId);

  if (!Number.isInteger(requestId) || requestId <= 0) {
    return res.status(400).json({ error: "Invalid request ID" });
  }

  const request = await prisma.maintenanceRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      requesterId: true,
      assignedToId: true
    }
  });

  if (!request) {
    return res.status(404).json({
      error: "Maintenance request not found"
    });
  }

  if (!canAccessRequest(request, req.user)) {
    return res.status(403).json({
      error: "Access denied"
    });
  }

  const comments = await prisma.comment.findMany({
    where: { requestId },
    include: {
      author: {
        select: { id: true, name: true, role: true }
      }
    },
    orderBy: { createdAt: "asc" }
  });

  res.json(comments);
}));

// CREATE COMMENT
router.post(
  "/",
  authorizeRoles(
    UserRole.REQUESTER,
    UserRole.TECHNICIAN,
    UserRole.ADMIN
  ),
  validateBody(commentSchema),
  asyncHandler(async (req, res) => {
    const requestId = Number(req.params.requestId);

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({
        error: "Invalid request ID"
      });
    }

    const request = await prisma.maintenanceRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        requesterId: true,
        assignedToId: true
      }
    });

    if (!request) {
      return res.status(404).json({
        error: "Maintenance request not found"
      });
    }

    if (!canAccessRequest(request, req.user)) {
      return res.status(403).json({
        error: "Access denied"
      });
    }

    const comment = await prisma.comment.create({
      data: {
        content: req.validatedBody.content,
        authorId: req.user.userId,
        requestId
      },
      include: {
        author: {
          select: { id: true, name: true, role: true }
        }
      }
    });

    res.status(201).json(comment);
  })
);

module.exports = router;
