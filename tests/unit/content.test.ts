import { describe, expect, it } from "vitest";
import { engineeringSteps, projects } from "@/data/portfolio";

describe("portfolio content", () => {
  it("contains the three approved independent concept projects", () => {
    expect(projects).toHaveLength(3);
    expect(projects.map((project) => project.name)).toEqual([
      "Resource Scheduler",
      "AI Workflow Studio",
      "Operations Desk",
    ]);
  });
  it("contains four engineering stages", () => {
    expect(engineeringSteps).toHaveLength(4);
  });
});
