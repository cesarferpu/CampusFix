const clients = new Set();

function addClient(response, user) {
  const client = { response, user };

  clients.add(client);

  response.on("close", () => {
    clients.delete(client);
  });
}

function notifyRequestStatusChanged(request) {
  const notification = {
    id: request.id,
    title: request.title,
    status: request.status
  };

  for (const client of clients) {
    const { response, user } = client;

    if (response.destroyed) {
      clients.delete(client);
      continue;
    }

    const canReceive =
      user.role === "ADMIN" ||
      (user.role === "REQUESTER" &&
        request.requesterId === user.userId) ||
      (user.role === "TECHNICIAN" &&
        request.assignedToId === user.userId);

    if (!canReceive) {
      continue;
    }

    response.write("event: request-status-updated\n");
    response.write(`data: ${JSON.stringify(notification)}\n\n`);
  }
}

module.exports = {
  addClient,
  notifyRequestStatusChanged
};
