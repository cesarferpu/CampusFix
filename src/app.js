const express = require("express");
const cors = require("cors");

const healthRoutes = require("./routes/health.routes");
const buildingRoutes = require("./routes/buildings.routes");
const requestRoutes = require("./routes/requests.routes");
const commentRoutes = require("./routes/comments.routes");
const errorHandler = require("./middleware/errorHandler");
const userRoutes = require("./routes/users.routes");
const authRoutes = require("./routes/auth.routes");
const graphql = require("./graphql");
const notificationsRoutes = require("./routes/notifications.routes");

const { authenticateToken } = require("./middleware/auth.middleware");

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

// GraphQL is placed before express.json so Yoga can read its own request body.
app.use("/graphql", authenticateToken, graphql);
app.use(express.json({ limit: "1mb" }));
// Public routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
// Protected routes
app.use("/api/buildings", authenticateToken, buildingRoutes);
app.use("/api/requests", authenticateToken, requestRoutes);
app.use("/api/requests/:requestId/comments", authenticateToken, commentRoutes);
app.use("/api/users", authenticateToken, userRoutes);
app.use("/api/notifications", authenticateToken, notificationsRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use(errorHandler);

module.exports = app;
