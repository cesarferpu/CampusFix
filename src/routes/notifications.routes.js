const express = require("express");
const { addClient } = require("../lib/notifications");

const router = express.Router();

router.get("/", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  res.flushHeaders();

  res.write("event: connected\n");
  res.write('data: {"message":"Connected to CampusFix notifications"}\n\n');

  addClient(res, req.user);
});

module.exports = router;
