const express = require("express");
const { z } = require("zod");
const {
  RequestCategory,
  RequestPriority,
  RequestStatus,
  UserRole
} = require("@prisma/client");

const prisma = require("../lib/prisma");
const { notifyRequestStatusChanged } = require("../lib/notifications");
const asyncHandler = require("../utils/asyncHandler");
const validateBody = require("../middleware/validateBody");
const { authorizeRoles } = require("../middleware/auth.middleware");

const router = express.Router();

const createRequestSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(2000),
  category: z.nativeEnum(RequestCategory),
  priority: z.nativeEnum(RequestPriority).optional(),
  roomId: z.coerce.number().int().positive()
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(RequestStatus)
});

const assignSchema = z.object({
  assignedToId: z.coerce.number().int().positive()
});

const requestInclude = {
  room: {
    include: { building: true }
  },
  requester: {
    select: { id: true, name: true, email: true, role: true }
  },
  assignedTo: {
    select: { id: true, name: true, email: true, role: true }
  },
  _count: {
    select: { comments: true }
  }
};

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

// GET ALL REQUESTS
router.get("/", asyncHandler(async (req, res) => {
  const filters = {};

  if (req.query.status) {
    if (!Object.values(RequestStatus).includes(req.query.status)) {
      return res.status(400).json({ error: "Invalid status filter" });
    }
    filters.status = req.query.status;
  }

  if (req.query.category) {
    if (!Object.values(RequestCategory).includes(req.query.category)) {
      return res.status(400).json({ error: "Invalid category filter" });
    }
    filters.category = req.query.category;
  }

  let accessFilter = {};

  if (req.user.role === UserRole.REQUESTER) {
    accessFilter.requesterId = req.user.userId;
  } else if (req.user.role === UserRole.TECHNICIAN) {
    accessFilter.assignedToId = req.user.userId;
  } else if (req.user.role !== UserRole.ADMIN) {
    return res.status(403).json({ error: "Access denied" });
  }

  const requests = await prisma.maintenanceRequest.findMany({
    where: {
      ...filters,
      ...accessFilter
    },
    include: requestInclude,
    orderBy: { createdAt: "desc" }
  });

  res.json(requests);
}));

// GET REQUEST DETAILS
router.get("/:requestId", asyncHandler(async (req, res) => {
  const id = Number(req.params.requestId);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid request ID" });
  }

  const request = await prisma.maintenanceRequest.findUnique({
    where: { id },
    include: {
      ...requestInclude,
      comments: {
        include: {
          author: {
            select: { id: true, name: true, role: true }
          }
        },
        orderBy: { createdAt: "asc" }
      }
    }
  });

  if (!request) {
    return res.status(404).json({ error: "Maintenance request not found" });
  }

  if (!canAccessRequest(request, req.user)) {
    return res.status(403).json({ error: "Access denied" });
  }

  res.json(request);
}));

// CREATE REQUEST
router.post(
  "/",
  authorizeRoles(UserRole.REQUESTER, UserRole.ADMIN),
  validateBody(createRequestSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;

    const room = await prisma.room.findUnique({
      where: { id: data.roomId },
      select: { id: true }
    });

    if (!room) {
      return res.status(400).json({ error: "Room not found" });
    }

    const request = await prisma.maintenanceRequest.create({
      data: {
        title: data.title,
        description: data.description,
        category: data.category,
        priority: data.priority,
        roomId: data.roomId,
        requesterId: req.user.userId
      },
      include: requestInclude
    });

    res.status(201).json(request);
  })
);

// CHANGE STATUS
router.patch(
  "/:requestId/status",
  authorizeRoles(UserRole.TECHNICIAN, UserRole.ADMIN),
  validateBody(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.requestId);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid request ID" });
    }

    const existing = await prisma.maintenanceRequest.findUnique({
      where: { id }
    });

    if (!existing) {
      return res.status(404).json({ error: "Maintenance request not found" });
    }

    if (
      req.user.role === UserRole.TECHNICIAN &&
      existing.assignedToId !== req.user.userId
    ) {
      return res.status(403).json({ error: "You can only update assigned requests" });
    }

    const updated = await prisma.maintenanceRequest.update({
      where: { id },
      data: { status: req.validatedBody.status },
      include: requestInclude
    });
    notifyRequestStatusChanged(updated);
    res.json(updated);
  })
);

// ASSIGN TECHNICIAN
router.patch(
  "/:requestId/assign",
  authorizeRoles(UserRole.ADMIN),
  validateBody(assignSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.requestId);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid request ID" });
    }

    const existing = await prisma.maintenanceRequest.findUnique({
      where: { id }
    });

    if (!existing) {
      return res.status(404).json({ error: "Maintenance request not found" });
    }

    const technician = await prisma.user.findUnique({
      where: { id: req.validatedBody.assignedToId },
      select: { id: true, role: true }
    });

    if (!technician || technician.role !== UserRole.TECHNICIAN) {
      return res.status(400).json({ error: "The selected user is not a technician" });
    }

    const updated = await prisma.maintenanceRequest.update({
      where: { id },
      data: {
        assignedToId: technician.id,
        status: RequestStatus.ASSIGNED
      },
      include: requestInclude
    });
    notifyRequestStatusChanged(updated);
    res.json(updated);
  })
);

module.exports = router;
