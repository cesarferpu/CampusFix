# CampusFix

CampusFix is a web application that we developed to manage maintenance problems in university buildings. Students can report problems, technicians can handle the requests assigned to them, and administrators can manage the buildings, rooms and assignments.

## Main features

- Login with different user roles.
- Create and view maintenance requests.
- Assign requests to technicians.
- Change the status of a request.
- Add comments to requests.
- Consult data through a REST API and GraphQL.
- Receive status notifications through SSE.
- Use an independent command-line client to access the API.

## Technologies

The project uses the following technologies:

The main technologies used in the project are:

- **Frontend:** React 19 and Vite 8
- **Backend:** Node.js 22 and Express 4
- **Database:** PostgreSQL 16
- **ORM:** Prisma 6
- **APIs:** REST and GraphQL (GraphQL Yoga)
- **Notifications:** Server-Sent Events (SSE)
- **Authentication:** JWT
- **Password hashing:** bcryptjs
- **Validation:** Zod

The versions are based on the dependency lock files included in the project.

## Project structure

```text
CampusFix_Backend_Part5/
├── frontend/                 # React application
├── independent-client/       # Independent Node.js clients
│   ├── campusfix-client.js
│   └── notifications-client.js
├── prisma/
│   ├── migrations/            # Database migrations
│   ├── schema.prisma          # Database model
│   └── seed.js                # Initial demo data
├── src/
│   ├── lib/
│   │   ├── prisma.js
│   │   └── notifications.js
│   ├── middleware/
│   ├── routes/
│   ├── app.js
│   ├── graphql.js
│   └── server.js
├── openapi.yaml                # REST API documentation
├── docker-compose.yml
├── package.json
└── README.md
```

## Requirements

To run the project locally, you need:

- Node.js 22.12 or later (the application was run in the group's environment with Node.js 24.21.0).
- npm.
- Docker Desktop.

## Installation and configuration

Run the following commands from the main project folder.

### 1. Start PostgreSQL

```bash
docker compose up -d db
```

This starts the PostgreSQL database in Docker. The database is available on port `5433`.

### 2. Install backend dependencies

```bash
npm ci
```

### 3. Create the environment file

Copy `.env.example` to `.env`.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` and check the values. The default local configuration is:

```env
DATABASE_URL="postgresql://postgres:123@localhost:5433/campusfix?schema=public"
PORT=3000
CLIENT_URL="http://localhost:5173"
JWT_SECRET="replace_with_a_long_random_secret"
```

Change `JWT_SECRET` to a long random value before using the application outside the local demo environment. Do not commit the real `.env` file or share its secret.

### 4. Prepare the database

```bash
npm run prisma:generate
npx prisma migrate deploy
npm run db:seed
```

These commands generate Prisma Client, apply the database migrations and add the demo users and initial data.

### 5. Start the backend

In the main project folder:

```bash
npm run dev
```

The backend will be available at:

`http://localhost:3000`

You can check that it is running at:

`http://localhost:3000/api/health`

### 6. Start the frontend

Open a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

The frontend will be available at:

`http://localhost:5173`

The Vite development server forwards `/api` requests to the backend.

### Optional frontend checks

From the `frontend` folder, you can run:

```bash
npm run lint
npm run build
```

## Demo accounts

The seed creates three demo accounts. All three use the same password:

`CampusFix123!`

- **Student (REQUESTER):** `student@campusfix.local`
- **Technician:** `technician@campusfix.local`
- **Administrator:** `admin@campusfix.local`

These accounts and their password are for local demonstration only.

## User roles and permissions

**REQUESTER (student)**

- Can create maintenance requests.
- Can view their own requests.
- Can read and add comments to their own requests.
- Cannot assign technicians or change request statuses.

**TECHNICIAN**

- Can view requests assigned to them.
- Can read and add comments to assigned requests.
- Can change the status of assigned requests.
- Cannot assign requests to technicians.

**ADMIN**

- Can view all maintenance requests.
- Can create requests.
- Can change request statuses.
- Can assign requests to technicians.
- Can create buildings and rooms.

Permissions are checked by the backend. The frontend does not decide access by itself.

## Application structure

The React frontend communicates with the Express backend through HTTP requests. The backend checks authentication, permissions and input data before using Prisma to read or update PostgreSQL.

The project also provides two additional communication methods:

- GraphQL is available at `/graphql` for clients that need to query or update maintenance requests.
- SSE is available at `/api/notifications` to send request status notifications to connected clients.

The independent clients are separate Node.js programs. They do not depend on the React frontend.

## Database model

The database contains five main entities:

The main entities are:

- `User`: stores students, technicians and administrators.
- `Building`: stores the university buildings.
- `Room`: stores the rooms inside each building.
- `MaintenanceRequest`: stores the maintenance problems reported by users.
- `Comment`: stores comments made on a request.

Main relationships:

- A building can have several rooms.
- A room can have several maintenance requests.
- A user can create several maintenance requests.
- A technician can be assigned several maintenance requests.
- A maintenance request can have several comments.
- Each comment has an author.

The model also uses enums for user roles, request categories, priorities and statuses. A room number must be unique within its building, and user email addresses are unique.

## REST API

The main REST API uses HTTP and JSON.

**Base URL:**

`http://localhost:3000`

The health check and login are public. The other routes require a JWT token in the header:

```http
Authorization: Bearer YOUR_TOKEN
```

The token is returned by `POST /api/auth/login`.

### Main endpoints

The main endpoints are listed below. Routes marked as authenticated require a valid JWT token.

- `GET /api/health` — public; checks if the API is running.
- `POST /api/auth/login` — public; logs in and returns a JWT token.
- `GET /api/buildings` — authenticated; lists buildings and their rooms.
- `POST /api/buildings` — ADMIN; creates a building.
- `GET /api/buildings/{buildingId}/rooms` — authenticated; lists the rooms in a building.
- `POST /api/buildings/{buildingId}/rooms` — ADMIN; creates a room.
- `GET /api/requests` — authenticated; lists the requests the current user can access.
- `GET /api/requests/{requestId}` — authenticated; returns the details of a request.
- `POST /api/requests` — REQUESTER or ADMIN; creates a maintenance request.
- `PATCH /api/requests/{requestId}/status` — TECHNICIAN or ADMIN; changes the status. Technicians can only update requests assigned to them.
- `PATCH /api/requests/{requestId}/assign` — ADMIN; assigns a request to a technician.
- `GET /api/requests/{requestId}/comments` — users with access to the request; lists its comments.
- `POST /api/requests/{requestId}/comments` — users with access to the request; adds a comment.
- `GET /api/users/technicians` — authenticated; lists technicians.
- `GET /api/notifications` — authenticated; opens the SSE connection.

The request list can be filtered with the `status` and `category` query parameters.

The full REST API contract, including request fields, response formats and common errors, is available in [`openapi.yaml`](./openapi.yaml).

### Login example

Request:

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "email": "student@campusfix.local",
  "password": "CampusFix123!"
}
```

The response contains the JWT token and basic user information. Use the token in the `Authorization` header when calling protected endpoints.

## GraphQL API

GraphQL is available at:

`http://localhost:3000/graphql`

The endpoint requires the same JWT token as the REST API.

The project includes one query and one mutation:

**Query maintenance requests**

```graphql
query {
  maintenanceRequests {
    id
    title
    status
  }
}
```

The query only returns requests that the current user is allowed to see:

- REQUESTER: their own requests.
- TECHNICIAN: requests assigned to them.
- ADMIN: all requests.

**Update a request status**

```graphql
mutation {
  updateRequestStatus(id: "1", status: RESOLVED) {
    id
    title
    status
  }
}
```

Only technicians and administrators can use this mutation. Technicians can only update requests assigned to them.

## SSE notifications

CampusFix uses Server-Sent Events (SSE) to send notifications from the backend to connected clients.

**Endpoint:**

`GET /api/notifications`

The endpoint requires a JWT token and keeps the connection open. When a request is assigned or its status changes, the server can send the event:

`request-status-updated`

The event data contains:

```json
{
  "id": 1,
  "title": "Projector not working",
  "status": "RESOLVED"
}
```

Notifications are only sent to users who can access the request:

- Administrators can receive all request notifications.
- A requester can receive notifications about their own requests.
- A technician can receive notifications about requests assigned to them.

The server sends notifications after status changes through REST or GraphQL, and after a technician is assigned through REST.

## Independent clients

The project includes two command-line clients in the `independent-client` folder. They run as separate Node.js processes and do not require the React frontend.

Start the backend before running either client.

### 1. Maintenance request client

From the main project folder:

```bash
node independent-client/campusfix-client.js
```

The client asks for an email and password, lists the requests available to that user through GraphQL, and allows the user to update a request status if their role permits it.

### 2. Notifications client

Open another terminal and run:

```bash
node independent-client/notifications-client.js
```

After login, the client connects to the SSE endpoint and waits for notifications. Keep this terminal open while changing a request status from the other client or from the web application.

Press `Ctrl + C` to stop the notifications client.

Both clients use the backend URL `http://localhost:3000` by default. To use another backend address, set the `CAMPUSFIX_API_URL` environment variable before starting the client.

## Testing

The main flows were tested manually using PowerShell and the three demo accounts. The checks included successful operations and cases where the backend should reject a request.

We tested the main features manually using PowerShell and the three demo accounts. These were the checks we carried out:

- Logging in with an incorrect password returned `401 Unauthorized`.
- Trying to access requests without a token returned `401 Unauthorized`.
- Creating a request without the required fields returned `400 Bad Request`, including validation details.
- A student trying to change a request status through REST received `403 Forbidden`.
- A technician could update a request assigned to them.
- A technician could not update a request assigned to someone else and received `403 Forbidden`.
- An administrator could assign a request to a technician. The request status changed to `ASSIGNED`.
- An authenticated GraphQL query only returned requests that the user was allowed to see.
- A student trying to change a status through GraphQL received a `FORBIDDEN` error.
- A technician could update an assigned request through GraphQL, but not an unassigned one.
- The independent client could list and update a request through GraphQL.
- The notifications client connected through SSE and received `request-status-updated` after a change.

These are manual tests, not an automated test suite. The steps can be repeated locally using the demo accounts and the commands in this README.

## Team members and work distribution

We developed the project as a group of two students.

The group members were:

- **Óscar David Imbaquingo Yugsi** — 260001321
- **César Fernández Puerma** — 260001318

We mainly divided the work in this way:

**Óscar David Imbaquingo Yugsi**

- Database model and Prisma.
- Backend and REST API.
- Authentication and user permissions.
- GraphQL operations.

**César Fernández Puerma**

- React frontend and its connection to the backend.
- Independent Node.js client.
- SSE notification client and integration.

**Work shared by both members**

We also worked together on planning, putting the different parts together, testing, fixing problems and writing the documentation. The list above shows what each of us focused on most, but we both helped with the project as a whole.

## Use of AI tools

ChatGPT (OpenAI) was used as a support tool during the project. It helped with understanding requirements, discussing implementation options, reviewing code and solving errors.

## Git repository

The source ZIP contains the project files but does not include the `.git` directory or commit history. The shared Git repository or its history should therefore be provided separately if the teacher needs to review the development history and each member's contributions.

## Stopping the application

To stop the database:

```bash
docker compose down
```

To remove the database volume and all stored local data:

```bash
docker compose down -v
```

**Warning:** `docker compose down -v` deletes the local database data. Only use it when you want to reset the demo database.
