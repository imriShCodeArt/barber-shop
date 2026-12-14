# Project Management

**Status:** Proposed for founder review.

[GitHub Project #9](https://github.com/users/imriShCodeArt/projects/9) is the single execution board. [ROADMAP.md](ROADMAP.md) defines strategic outcomes; [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [DOMAIN_MODEL.md](DOMAIN_MODEL.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [UI_SPEC.md](UI_SPEC.md) govern requirements and implementation.

## Work items

Use GitHub issues for actionable work and link them to the project. Each task has one reviewable outcome, scope, acceptance criteria, dependencies and an owner when assigned. Split larger outcomes into parent issues and independently reviewable sub-issues; use milestones for release goals. Link existing work instead of duplicating it.

## Workflow

| Status | Meaning |
| --- | --- |
| Backlog | Proposed, unapproved or not ready |
| Ready | Founder-approved, scoped, testable and free of unresolved blockers |
| In Progress | A contributor is implementing the task |
| In Review | A linked pull request or outcome awaits review |
| Done | Acceptance criteria met, evidence recorded and required PR merged by the founder |

Track blockers through issue dependencies, not a second status. Work may proceed in parallel when dependencies and ownership permit. Return incomplete work to the appropriate status. Close rejected, cancelled or superseded work with a reason and link any replacement; do not count it as completed delivery.

## Project configuration

Use Status, Assignees, Milestone, Priority and labels; use issue relationships for parent tasks and dependencies. Assign priority only when agreed. Keep views for Strategic overview (group by milestone), Milestones, Backlog, Ready to execute, Development (In Progress/In Review), Blocked (unresolved dependencies), Community (community contributions) and Completed (Done).

## Delivery and maintenance

Regularly reconcile the backlog with accepted specifications, remove duplicates without losing history, and prioritize the next unblocked outcomes. A release is complete only when its acceptance criteria and required checks pass, blocking issues are resolved, documentation and upgrade guidance are current, and the founder approves release.

Follow [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md) and [SECURITY.md](SECURITY.md). Small documentation fixes may go directly to a PR. Proposals do not become accepted by entering the board or merging a proposal; only the founder accepts decisions and merges PRs.
