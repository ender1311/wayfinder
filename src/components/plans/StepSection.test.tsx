import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import StepSection from "@/components/plans/StepSection";

describe("StepSection", () => {
  it("renders the step number, title, and children", () => {
    render(
      <StepSection step={2} title="Filter languages">
        <p>Body content</p>
      </StepSection>,
    );

    expect(screen.getByText("2")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Filter languages" })).toBeDefined();
    expect(screen.getByText("Body content")).toBeDefined();
  });

  it("renders hint text and the actions slot when provided", () => {
    render(
      <StepSection
        step={3}
        title="Results"
        hint="Pick a view"
        actions={<button type="button">Refresh</button>}
      >
        <div />
      </StepSection>,
    );

    expect(screen.getByText("Pick a view")).toBeDefined();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeDefined();
  });

  it("marks the badge active when active is set", () => {
    render(
      <StepSection step={1} title="Choose" active>
        <div />
      </StepSection>,
    );

    expect(screen.getByText("1").className).toContain("yv-step-badge-active");
  });
});
