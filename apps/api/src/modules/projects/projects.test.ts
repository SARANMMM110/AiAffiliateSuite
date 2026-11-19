import { afterAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";

const emails: string[] = [];

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("projects API", () => {
  const app = buildTestApp();

  it("supports CRUD and enforces ownership", async () => {
    const owner = await registerAndLogin(app);
    const other = await registerAndLogin(app);
    emails.push(owner.email, other.email);

    const created = await owner.agent
      .post("/api/projects")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({ name: "Launch Kit", description: "Phase 1 project" });

    expect(created.status).toBe(201);
    const projectId = created.body.data.project.id as string;

    const listed = await owner.agent.get("/api/projects");
    expect(listed.status).toBe(200);
    expect(listed.body.data.items.some((p: { id: string }) => p.id === projectId)).toBe(
      true,
    );

    const forbidden = await other.agent.get(`/api/projects/${projectId}`);
    expect(forbidden.status).toBe(403);

    const patched = await owner.agent
      .patch(`/api/projects/${projectId}`)
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({ name: "Launch Kit v2" });
    expect(patched.status).toBe(200);
    expect(patched.body.data.project.name).toBe("Launch Kit v2");

    const deleted = await owner.agent
      .delete(`/api/projects/${projectId}`)
      .set("X-CSRF-Token", owner.csrf ?? "");
    expect(deleted.status).toBe(200);
  });
});
