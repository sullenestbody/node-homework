require("dotenv").config();
const request = require("supertest");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const prisma = require("../db/prisma");
let agent;
let saveRes;

const { app, server } = require("../app");

beforeAll(async () => {
  // Clear the test database
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();

  agent = request.agent(app);
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

it("keeps Render health checks outside the API rate limit", async () => {
  const before = await request(app).get("/api/tasks").expect(401);
  await request(app)
    .get("/health")
    .expect(200, { status: "ok", db: "connected" });
  const after = await request(app).get("/api/tasks").expect(401);

  expect(before.headers["x-ratelimit-remaining"]).toMatch(/^\d+$/);
  expect(Number(after.headers["x-ratelimit-remaining"])).toBe(
    Number(before.headers["x-ratelimit-remaining"]) - 1,
  );
});

describe("register a user", () => {
  it("46. it creates the user entry", async () => {
    const newUser = {
      name: "John Deere",
      email: "jdeere@example.com",
      password: "Pa$$word20",
    };

    saveRes = await agent
      .post("/api/users/register")
      .set("X-Recaptcha-Test", process.env.RECAPTCHA_BYPASS)
      .send(newUser);

    expect(saveRes.status).toBe(201);
  });

  it("47. registration returns the expected name", () => {
    expect(saveRes.body.user.name).toBe("John Deere");
  });

  it("48. registration returns a csrfToken", () => {
    expect(saveRes.body.csrfToken).toBeTruthy();
  });

  it("49. the registered user can logon", async () => {
    saveRes = await agent.post("/api/users/logon").send({
      email: "jdeere@example.com",
      password: "Pa$$word20",
    });

    expect(saveRes.status).toBe(200);
  });

  it("50. the logged in user can access tasks", async () => {
    const res = await agent.get("/api/tasks");

    expect(res.status).toBe(200);
    expect(res.body.tasks.map((task) => task.priority).sort()).toEqual([
      "high",
      "low",
      "medium",
    ]);
  });

  it("51. the user can logoff", async () => {
    const res = await agent
      .post("/api/users/logoff")
      .set("X-CSRF-Token", saveRes.body.csrfToken);

    expect(res.status).toBe(200);
  });

  it("52. the logged out user cannot access tasks", async () => {
    await agent.get("/api/tasks").expect(401);
    await agent.get("/api/tasks?priority=high").expect(401);
  });
});

describe("GET /api/tasks by priority", () => {
  const owner = request.agent(app);

  beforeAll(async () => {
    const signup = await owner
      .post("/api/users/register")
      .set("X-Recaptcha-Test", process.env.RECAPTCHA_BYPASS)
      .send({
        name: "Taylor Park",
        email: "taylor@example.com",
        password: "Pa$$word20",
      })
      .expect(201);

    await owner
      .post("/api/tasks/bulk")
      .set("X-CSRF-Token", signup.body.csrfToken)
      .send({
        tasks: [
          { title: "Pay rent", priority: "high" },
          { title: "Pay utilities", priority: "high" },
          { title: "Pay library fee", priority: "low" },
        ],
      })
      .expect(201);
  });

  it.each(["low", "medium", "high"])(
    "returns only the owner's %s tasks",
    async (priority) => {
      const { body } = await owner
        .get("/api/tasks")
        .query({ priority })
        .expect(200);

      expect(body.tasks.length).toBeGreaterThan(0);
      for (const task of body.tasks) {
        expect(task.priority).toBe(priority);
        expect(task.User.email).toBe("taylor@example.com");
      }
    },
  );

  it("applies both filters before counting and paginating", async () => {
    const { body } = await owner
      .get("/api/tasks")
      .query({ priority: "high", find: "pay", limit: 1 })
      .expect(200);

    expect(body.tasks).toHaveLength(1);
    expect(body.tasks[0].title).toMatch(/^Pay /);
    expect(body.tasks[0].priority).toBe("high");
    expect(body.pagination).toMatchObject({
      total: 2,
      pages: 2,
      hasNext: true,
    });
  });

  it("keeps the no-results response for an empty match", async () => {
    await owner.get("/api/tasks?find=pay&priority=medium").expect(404);
  });

  it.each(["urgent", "", "low&priority=high"])(
    "rejects invalid priority=%s",
    async (value) => {
      await owner.get(`/api/tasks?priority=${value}`).expect(400);
    },
  );
});
