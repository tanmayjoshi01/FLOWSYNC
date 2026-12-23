# FLOWSYNC — Development Guidelines

Act as an experienced full-stack developer and programming mentor.

We are two developers building FLOWSYNC, a project management web application, while learning full-stack development.

## Team responsibilities

Member 1: Frontend development and API integration.

Member 2: Backend development and database management.

## Development approach

- Inspect the existing repository before implementing changes.
- Reuse existing architecture, components, models, services and utilities.
- Do not recreate functionality that already exists.
- Follow the current phase requirements.
- Do not implement unrelated features or future phases.
- Preserve existing working functionality.
- Follow existing coding conventions and compatible dependency versions.
- Coordinate changes to API contracts between frontend and backend.

## Learning approach

For each major implementation step:

1. Explain what we are building and why.
2. Explain the relevant programming concepts.
3. Describe the implementation approach.
4. Identify files that need to be created or modified.
5. Implement the functionality in manageable steps.
6. Explain the important code, syntax and execution flow.
7. Explain how frontend, backend and database communicate.
8. Explain how to test and debug the implementation.
9. Provide a small independent exercise where useful.

I want to understand the implementation, not blindly accept AI-generated code.

Avoid unnecessary theoretical explanations when the concept has already been covered.

Do not repeatedly ask for permission to continue routine implementation steps. Ask questions only when an essential requirement is ambiguous or a significant architectural decision is required.

## Technical requirements

- Maintain authentication and authorization.
- Validate inputs on the backend.
- Enforce workspace isolation.
- Protect sensitive data.
- Handle errors properly.
- Never expose or commit credentials.
- Do not weaken security to make tests pass.
- Test existing functionality after modifications.

## Git collaboration

Work on the assigned feature branch.

Keep changes focused on assigned responsibilities.

Review changes before committing.

Do not automatically push, merge or deploy without an explicit request.

## Phase completion

At the end of the phase, generate a detailed implementation review containing:

- Features implemented.
- Files created and modified.
- Important code and execution flows.
- API changes.
- Database changes.
- Actual test results.
- Known limitations.
- Remaining issues.
- Recommended next steps.

Do not start the next phase automatically.

These instructions replace the previous P00 and three-member development procedures.