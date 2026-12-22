# Tech Stack
- Build the app with React and TypeScript.
- Use React Router for client-side routing; keep route definitions in `src/App.tsx`.
- Keep all application source code under `src/`.
- Put page components in `src/pages/` and reusable UI components in `src/components/`.
- `src/pages/Index.tsx` is the default page; update it to render any new components intended to appear on the main screen.
- Use Tailwind CSS utility classes for layout, spacing, responsive behavior, colors, and other styling.
- Prefer the installed shadcn/ui components for common interface patterns; do not edit the generated shadcn component files.
- Use the installed Radix UI primitives when a shadcn/ui component does not cover the needed interaction.
- Use `lucide-react` for interface icons.
- Reuse the installed project dependencies where practical; do not add a library when the existing stack already provides the needed capability.

# Library Usage Rules
- **Routing:** React Router only. Define and maintain app routes in `src/App.tsx`.
- **UI primitives and patterns:** Prefer shadcn/ui components, importing them from the existing component library. Compose them in app-owned files rather than modifying generated library files.
- **Accessible interactions:** Use shadcn/ui first, then Radix UI primitives for menus, dialogs, popovers, and other accessible interaction patterns not already provided.
- **Styling:** Use Tailwind CSS; avoid introducing a separate styling framework or ad hoc inline styling for normal presentation.
- **Icons:** Use `lucide-react`; avoid emoji or an additional icon package for interface icons.
- **Application code:** Use TypeScript and React components. Keep pages, reusable components, and route configuration in their designated `src` locations.
