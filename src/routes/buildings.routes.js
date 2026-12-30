const express = require("express");
const { z } = require("zod");
const { UserRole } = require("@prisma/client");

const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");
const validateBody = require("../middleware/validateBody");
const { authorizeRoles } = require("../middleware/auth.middleware");

const router = express.Router();

const buildingSchema = z.object({
  name: z.string().trim().min(2).max(100),
  address: z.string().trim().max(200).optional()
});

const roomSchema = z.object({
  number: z.string().trim().min(1).max(30),
  floor: z.coerce.number().int().optional()
});

// GET ALL BUILDINGS
router.get("/", asyncHandler(async (req, res) => {
  const buildings = await prisma.building.findMany({
    include: { rooms: true },
    orderBy: { name: "asc" }
  });

  res.json(buildings);
}));

// CREATE BUILDING - ADMIN ONLY
router.post(
  "/",
  authorizeRoles(UserRole.ADMIN),
  validateBody(buildingSchema),
  asyncHandler(async (req, res) => {
    const building = await prisma.building.create({
      data: req.validatedBody
    });

    res.status(201).json(building);
  })
);

// GET BUILDING ROOMS
router.get("/:buildingId/rooms", asyncHandler(async (req, res) => {
  const buildingId = Number(req.params.buildingId);

  if (!Number.isInteger(buildingId) || buildingId <= 0) {
    return res.status(400).json({ error: "Invalid building ID" });
  }

  const building = await prisma.building.findUnique({
    where: { id: buildingId }
  });

  if (!building) {
    return res.status(404).json({ error: "Building not found" });
  }

  const rooms = await prisma.room.findMany({
    where: { buildingId },
    orderBy: [{ floor: "asc" }, { number: "asc" }]
  });

  res.json(rooms);
}));

// CREATE ROOM - ADMIN ONLY
router.post(
  "/:buildingId/rooms",
  authorizeRoles(UserRole.ADMIN),
  validateBody(roomSchema),
  asyncHandler(async (req, res) => {
    const buildingId = Number(req.params.buildingId);

    if (!Number.isInteger(buildingId) || buildingId <= 0) {
      return res.status(400).json({ error: "Invalid building ID" });
    }

    const building = await prisma.building.findUnique({
      where: { id: buildingId }
    });

    if (!building) {
      return res.status(404).json({ error: "Building not found" });
    }

    const room = await prisma.room.create({
      data: {
        ...req.validatedBody,
        buildingId
      }
    });

    res.status(201).json(room);
  })
);

module.exports = router;
