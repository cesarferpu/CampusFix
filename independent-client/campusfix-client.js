const readline = require("node:readline/promises");
const { stdin: input, stdout: output } = require("node:process");

const API_URL = process.env.CAMPUSFIX_API_URL || "http://localhost:3000";

async function login(email, password) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Login failed.");
  }

  return result;
}

async function graphqlRequest(token, query, variables = {}) {
  const response = await fetch(`${API_URL}/graphql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ query, variables })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }

  if (result.errors && result.errors.length > 0) {
    throw new Error(result.errors[0].message);
  }

  return result.data;
}

async function main() {
  const rl = readline.createInterface({ input, output });

  try {
    console.log("\n=== CampusFix - Independent Client ===\n");
    console.log(`Connecting to: ${API_URL}\n`);

    const email = await rl.question("Email: ");
    const password = await rl.question("Password: ");

    const session = await login(email.trim(), password);
    console.log(`\nLogged in as: ${session.user.name} (${session.user.role})`);

    const listQuery = `
      query {
        maintenanceRequests {
          id
          title
          status
        }
      }
    `;

    const data = await graphqlRequest(session.token, listQuery);
    const requests = data.maintenanceRequests;

    console.log("\nMaintenance requests available to this user:\n");

    if (requests.length === 0) {
      console.log("There are no available maintenance requests.");
      return;
    }

    for (const request of requests) {
      console.log(
        `ID: ${request.id} | ${request.title} | Status: ${request.status}`
      );
    }

    console.log("\nPress Enter when asked for an ID to exit.\n");

    const requestId = (
      await rl.question("ID of the request you want to update: ")
    ).trim();

    if (!requestId) {
      console.log("\nNo changes were made.");
      return;
    }

    const selectedRequest = requests.find(
      (request) => String(request.id) === requestId
    );

    if (!selectedRequest) {
      console.log("\nThat ID is not in the list of available requests.");
      return;
    }

    console.log("\nAvailable statuses: SUBMITTED, ASSIGNED, IN_PROGRESS, RESOLVED");

    const status = (await rl.question("New status: ")).trim().toUpperCase();

    const allowedStatuses = [
      "SUBMITTED",
      "ASSIGNED",
      "IN_PROGRESS",
      "RESOLVED"
    ];

    if (!allowedStatuses.includes(status)) {
      console.log("\nThe status you entered is not valid.");
      return;
    }

    const updateMutation = `
      mutation UpdateRequestStatus($id: ID!, $status: RequestStatus!) {
        updateRequestStatus(id: $id, status: $status) {
          id
          title
          status
        }
      }
    `;

    const updatedData = await graphqlRequest(session.token, updateMutation, {
      id: requestId,
      status
    });

    const updatedRequest = updatedData.updateRequestStatus;

    console.log("\nMaintenance request updated successfully:");
    console.log(`ID: ${updatedRequest.id}`);
    console.log(`Title: ${updatedRequest.title}`);
    console.log(`New status: ${updatedRequest.status}`);

  } catch (error) {
    console.error(`\nThe operation could not be completed: ${error.message}`);
  } finally {
    rl.close();
  }
}

main();
