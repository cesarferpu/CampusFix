function errorHandler(error, req, res, next) {
  console.error(error);

  if (error.code === "P2002") {
    return res.status(409).json({ error: "A record with this value already exists" });
  }

  if (error.code === "P2003") {
    return res.status(400).json({ error: "The referenced record does not exist" });
  }

  if (error.code === "P2025") {
    return res.status(404).json({ error: "Record not found" });
  }

  const status = error.status || 500;
  const message = status >= 500 ? "Internal server error" : error.message;

  return res.status(status).json({ error: message });
}

module.exports = errorHandler;
