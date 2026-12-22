# FLOWSYNC Client

React, TypeScript and Vite frontend for the P01 authentication and workspace interfaces.

## Commands

```powershell
npm install
npm run dev
npm run build
npm run preview
```

The app uses only local mock actions. No real API requests are made, and no token or session is persisted. Mock endpoint responses use the approved API envelope and public resource fields. UI components accept callbacks so API service functions can be connected without rewriting the forms or workspace views.

## Mock states

- `?mock=empty` displays the no-workspaces state.
- `?mock=error` displays the workspace-load error state.
- Login with `error@flowsync.test` displays the contract-shaped invalid-credentials error.
- Register with an email containing `taken` displays the duplicate-email conflict.

All other valid-looking credentials use mock success responses. These behaviors are for interface testing only and do not authenticate a user.

## UI foundation

Tailwind CSS 4 is enabled through the Vite plugin. `components.json` configures shadcn/ui conventions (New York style, CSS variables, and Lucide icons); UI primitives are source components in `src/components/ui` and use Radix Dialog for accessible modal behavior.