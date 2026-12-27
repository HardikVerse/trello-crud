# Trello CRUD API

A task management REST API built with **Node.js, Express, MongoDB and Mongoose**. Teams share boards inside an organization. Members can create tasks and move them through three stages. Organization admins manage membership and control deletions.

**[Run locally](#run-locally) · [Try the API](#try-the-api) · [Endpoint reference](#endpoint-reference) · [Roadmap](#roadmap)**

## How it works

- **Organizations** group users and boards. The creator becomes the first admin and member. Admins add existing users by username.
- **Boards** belong to one organization. Every member of that organization can view and create boards.
- **Tasks** belong to one board. A task starts as `up_next`. Members can change its name or set its status to `up_next`, `in_progress`, or `done`.

The API checks access through the stored relationships. For example, when a member updates a task, the server looks up the task, follows its board to the organization, and checks whether the signed-in user belongs to it.

## Run locally

Install Node.js with npm and start a local MongoDB instance. The examples below use Node.js 22 or newer.

### 1. Clone and install

```bash
git clone https://github.com/HardikVerse/trello-crud.git
cd trello-crud
npm ci
```

### 2. Configure the server

Run this command from the project root to generate a random JWT signing secret and write it to a new `.env` file. Skip this step if you already have a configured `.env`. The command refuses to overwrite an existing file.

```bash
node -e "require('node:fs').writeFileSync('.env', 'JWT_SECRET=' + require('node:crypto').randomBytes(32).toString('hex') + '\n', { flag: 'wx' })"
```

Keep `.env` private. The server reads `JWT_SECRET` from [config/env.js](config/env.js) and exits if the secret is missing.

| Setting | Default | Where to change it |
| --- | --- | --- |
| MongoDB connection | `mongodb://127.0.0.1:27017/trello` | [config/db.js](config/db.js) |
| HTTP port | `3000` | [server.js](server.js) |

### 3. Start the API

```bash
node server.js
```

Once MongoDB connects, the API listens at `http://localhost:3000`. The repository contains the backend only. To check that the API is responding, request `GET /profile` without a token. You should receive `401 Unauthorized`.

## Try the API

With the server running, save the following as `demo.mjs` in the project root. Run `node demo.mjs` in a second terminal. Each run creates a new user, organization, board and task in the configured database.

```js
import { randomUUID } from "node:crypto";

const baseURL = "http://localhost:3000";
let token;

async function request(method, path, body) {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(baseURL + path, {
        method,
        headers,
        body: JSON.stringify(body)
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(`${method} ${path} (${response.status}) ${data.message}`);
    }
    return data;
}

const account = {
    username: "demo_" + randomUUID().slice(0, 8),
    password: randomUUID()
};

await request("POST", "/register", account);
const login = await request("POST", "/login", account);
token = login.token;

const { orgId } = await request("POST", "/organizations", {
    orgName: "Study group",
    description: "Weekly programming practice"
});

const { newBoard } = await request("POST", `/organizations/${orgId}/boards`, {
    boardName: "Databases"
});

const { task } = await request("POST", `/boards/${newBoard._id}/tasks`, {
    taskName: "Practice MongoDB queries"
});

const updated = await request("PATCH", `/tasks/${task._id}`, {
    status: "done"
});

console.log(updated.task.taskName, updated.task.status);
```

Expected output after the update is `Practice MongoDB queries done`. The demo generates temporary credentials in memory. The records remain in MongoDB after the script exits.

## Endpoint reference

Send request bodies as JSON. For protected routes, include the token returned by `POST /login` in the following header.

```http
Authorization: Bearer <token>
```

Tokens expire after one hour. Log in again to get a new token. Replace path parameters such as `:boardId` with actual MongoDB IDs.

**Signed in** means any authenticated user. **Member** and **Admin** refer to roles in the organization that owns the requested resource. Admins also have member permissions.

### Accounts

| Method | Path | Access | Request or result |
| --- | --- | --- | --- |
| POST | `/register` | Public | Send `username` and `password`. Returns `userId`. |
| POST | `/login` | Public | Send `username` and `password`. Returns `token`. |
| GET | `/profile` | Signed in | Returns the current `userId`. |

Usernames are trimmed and lowercased. Registration requires a password of at least eight characters. The server hashes passwords with bcryptjs.

### Organizations and membership

| Method | Path | Access | Request or result |
| --- | --- | --- | --- |
| POST | `/organizations` | Signed in | Send `orgName` and `description`. Returns `orgId`. |
| GET | `/organizations` | Signed in | Lists the caller’s organizations in `userOrgs`. |
| GET | `/organizations/:orgId` | Member | Returns `organization`, including member IDs. |
| PATCH | `/organizations/:orgId` | Admin | Update `orgName`, `description`, or both. |
| DELETE | `/organizations/:orgId` | Admin | Delete the organization, its boards and their tasks. |
| POST | `/organizations/:orgId/members` | Admin | Send an existing user’s `username` to add them directly. |
| DELETE | `/organizations/:orgId/members/:memberId` | Admin | Remove a non-admin member by user ID. |

### Boards

| Method | Path | Access | Request or result |
| --- | --- | --- | --- |
| POST | `/organizations/:orgId/boards` | Member | Send `boardName`. Returns `newBoard`. |
| GET | `/organizations/:orgId/boards` | Member | Returns `boards`. |
| GET | `/boards/:boardId` | Member | Returns `board`. |
| PATCH | `/boards/:boardId` | Admin | Rename with `boardName`. |
| DELETE | `/boards/:boardId` | Admin | Delete the board and its tasks. |

### Tasks

| Method | Path | Access | Request or result |
| --- | --- | --- | --- |
| POST | `/boards/:boardId/tasks` | Member | Send `taskName`. Returns `task`. |
| GET | `/boards/:boardId/tasks` | Member | Returns `tasks`. |
| GET | `/tasks/:taskId` | Member | Returns `task`. |
| PATCH | `/tasks/:taskId` | Member | Update `taskName`, `status`, or both. |
| DELETE | `/tasks/:taskId` | Admin | Delete a task. |

### Response codes

Successful creations return `201`. Other successful requests return `200`.

| Code | Meaning |
| --- | --- |
| `400` | Invalid input, malformed ID or unsupported task status |
| `401` | Invalid credentials, missing token or expired token |
| `403` | Admin privileges required or attempted removal of an admin |
| `404` | Resource missing or outside the caller’s organization |
| `409` | Username taken or user already a member |
| `500` | Unexpected server error |

## Code layout

| Location | Responsibility |
| --- | --- |
| [server.js](server.js) | Connect to MongoDB and start the HTTP listener |
| [app.js](app.js) | Parse JSON and mount the four Express routers |
| [config/](config/) | Load the signing secret and configure MongoDB |
| [middleware/](middleware/) | Verify JWTs and enforce membership and admin permissions |
| [models/](models/) | Define the User, Organisation, Board and Task schemas |
| [routes/](routes/) | Validate requests and handle the 20 endpoints |

## Roadmap

The current version is intended for local development. Board and organization deletions use multiple database writes. If a later write fails, earlier changes can persist. Concurrent creation and deletion can also leave records pointing to a deleted parent.

- [ ] Add integration tests for cross-organization access, admin permissions and failure cases.
- [ ] Use transactions for related deletions and coordinate concurrent writes to parent records.
- [ ] Add rate limits to registration and login.
- [ ] Index frequent queries and paginate list responses.
- [ ] Centralize JSON error handling and tighten input validation.
