const express = require("express");
const router = express.Router();

router.get("/", (req, res) => {
  res.json({
    status: "ok",
    application: "CampusFix API"
  });
});

module.exports = router;
