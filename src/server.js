require("dotenv").config();

const app = require("./app");
const prisma = require("./lib/prisma");

const port = Number(process.env.PORT) || 3000;

const server = app.listen(port, () => {
  console.log(`CampusFix API running at http://localhost:${port}`);
});

async function shutdown() {
  console.log("Shutting down CampusFix API...");
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
