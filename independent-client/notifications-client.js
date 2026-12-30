const readline = require("node:readline/promises");
const { stdin: input, stdout: output } = require("node:process");

const API_URL = process.env.CAMPUSFIX_API_URL || "http://localhost:3000";

async function main() {
  const rl = readline.createInterface({ input, output });

  try {
    console.log("\n=== CampusFix - Notifications Client ===\n");

    const email = await rl.question("Email: ");
    const password = await rl.question("Password: ");

    const loginResponse = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password })
    });

    const session = await loginResponse.json();

    if (!loginResponse.ok) {
      throw new Error(session.error || "Login failed.");
    }

    console.log(`\nLogged in as: ${session.user.name}`);
    console.log("\nConnecting to notifications...");

    const response = await fetch(`${API_URL}/api/notifications`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        Accept: "text/event-stream"
      }
    });

    if (!response.ok) {
      throw new Error("Could not connect to notifications.");
    }

    console.log("\nConnected! Waiting for notifications...\n");
    console.log("Press Ctrl + C to exit.\n");

    const decoder = new TextDecoder();

    for await (const chunk of response.body) {
      const message = decoder.decode(chunk, { stream: true });
      process.stdout.write(message);
    }

  } catch (error) {
    console.error(`\nError: ${error.message}`);
  } finally {
    rl.close();
  }
}

main();
