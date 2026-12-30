const { PrismaClient, UserRole, RequestCategory, RequestPriority, RequestStatus } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("CampusFix123!", 10);

  const requester = await prisma.user.upsert({
    where: { email: "student@campusfix.local" },
    update: {},
    create: {
      name: "Demo Student",
      email: "student@campusfix.local",
      passwordHash,
      role: UserRole.REQUESTER
    }
  });

  const technician = await prisma.user.upsert({
    where: { email: "technician@campusfix.local" },
    update: {},
    create: {
      name: "Demo Technician",
      email: "technician@campusfix.local",
      passwordHash,
      role: UserRole.TECHNICIAN
    }
  });

  await prisma.user.upsert({
    where: { email: "admin@campusfix.local" },
    update: {},
    create: {
      name: "Demo Administrator",
      email: "admin@campusfix.local",
      passwordHash,
      role: UserRole.ADMIN
    }
  });

  const building = await prisma.building.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: "Main Building",
      address: "University Campus"
    }
  });

  const room = await prisma.room.upsert({
    where: {
      buildingId_number: {
        buildingId: building.id,
        number: "B204"
      }
    },
    update: {},
    create: {
      number: "B204",
      floor: 2,
      buildingId: building.id
    }
  });

  const existingRequest = await prisma.maintenanceRequest.findFirst({
    where: {
      title: "Projector not working",
      requesterId: requester.id
    }
  });

  if (!existingRequest) {
    const maintenanceRequest = await prisma.maintenanceRequest.create({
      data: {
        title: "Projector not working",
        description: "The projector in room B204 does not turn on.",
        category: RequestCategory.OTHER,
        priority: RequestPriority.NORMAL,
        status: RequestStatus.ASSIGNED,
        roomId: room.id,
        requesterId: requester.id,
        assignedToId: technician.id
      }
    });

    await prisma.comment.create({
      data: {
        content: "I will check the projector.",
        requestId: maintenanceRequest.id,
        authorId: technician.id
      }
    });
  }

  console.log("Demo data created.");
  console.log("Demo password for all seeded users: CampusFix123!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
