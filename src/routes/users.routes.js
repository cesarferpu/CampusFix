const express = require("express");
const { UserRole } = require("@prisma/client");
const prisma = require("../lib/prisma");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/technicians", asyncHandler(async (req, res) => {
  const technicians = await prisma.user.findMany({
    where: {
      role: UserRole.TECHNICIAN
    },
    select: {
      id: true,
      name: true,
      email: true
    },
    orderBy: {
      name: "asc"
    }
  });

  res.json(technicians);
}));

module.exports = router;
