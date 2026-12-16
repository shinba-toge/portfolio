import { Fragment } from "react";
import type { PortfolioProject, PreviewKind } from "@/data/portfolio";

// Illustrative, synthetic preview data only. The visual is not a live application.
const days = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;
const schedule = [
  { team: "Team A", bookings: ["Planning", "Dev", "Review", "", "Dev"] },
  { team: "Team B", bookings: ["Support", "Design", "", "Dev", "Review"] },
  { team: "Team C", bookings: ["", "Dev", "Test", "Support", ""] },
] as const;
const bookingColors = ["", " blue", " rose"] as const;

function SchedulePreview() {
  return (
    <>
      <div className="schedule-cell head">Team</div>
      {days.map((day) => (
        <div className="schedule-cell head" key={day}>
          {day}
        </div>
      ))}
      {schedule.map(({ team, bookings }, rowIndex) => (
        <Fragment key={team}>
          <div className="schedule-cell label">{team}</div>
          {days.map((day, dayIndex) => {
            const booking = bookings[dayIndex];
            const color = bookingColors[(rowIndex + dayIndex + 1) % bookingColors.length];

            return (
              <div className="schedule-cell" key={day}>
                {booking && (
                  <span className={`booking${color}`}>{booking}</span>
                )}
              </div>
            );
          })}
        </Fragment>
      ))}
    </>
  );
}

const workflowStages = ["Input", "Generate", "Evaluate", "Approve"] as const;

function FlowPreview() {
  return workflowStages.map((stage) => (
    <div
      className={stage === "Evaluate" ? "flow-node primary" : "flow-node"}
      key={stage}
    >
      {stage}
      <i />
    </div>
  ));
}

const operations = [
  { request: "REQ-001", owner: "Team A", status: "Approved" },
  { request: "REQ-002", owner: "Team B", status: "Pending" },
  { request: "REQ-003", owner: "Team A", status: "Review" },
  { request: "REQ-004", owner: "Team C", status: "Approved" },
] as const;

function OperationsPreview() {
  return (
    <>
      {["Request", "Owner", "Status"].map((header) => (
        <div className="op-cell head" key={header}>
          {header}
        </div>
      ))}
      {operations.map(({ request, owner, status }) => (
        <Fragment key={request}>
          <div className="op-cell">{request}</div>
          <div className="op-cell">{owner}</div>
          <div className="op-cell">{status}</div>
        </Fragment>
      ))}
    </>
  );
}

function PreviewCanvas({ kind }: { kind: PreviewKind }) {
  switch (kind) {
    case "schedule":
      return <SchedulePreview />;
    case "flow":
      return <FlowPreview />;
    case "op-table":
      return <OperationsPreview />;
  }
}

export function ProjectPreview({ project }: { project: PortfolioProject }) {
  return (
    <div className="app" aria-hidden="true">
      <div className="app-top">
        <span className="app-brand">
          <i />
          <span id="app-brand">{project.name}</span>
        </span>
        <span className="app-action" id="app-action">
          {project.action}
        </span>
      </div>
      <div className="app-body">
        <div className="app-sidebar" id="app-sidebar">
          {project.nav.map((item, index) =>
            index === 1 ? <b key={item}>{item}</b> : <span key={item}>{item}</span>,
          )}
        </div>
        <div className="app-content">
          <h3 className="app-title" id="app-title">
            {project.title}
          </h3>
          <div className="app-toolbar">
            <span id="toolbar-left">{project.left}</span>
            <span id="toolbar-right">{project.right}</span>
          </div>
          <div className={`app-canvas ${project.kind}`} id="app-canvas">
            <PreviewCanvas kind={project.kind} />
          </div>
        </div>
      </div>
    </div>
  );
}
