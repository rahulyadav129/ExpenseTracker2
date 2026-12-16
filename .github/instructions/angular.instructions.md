---
applyTo: "web/src/**/*.ts,web/src/**/*.html"
---

# Angular standards

- Standalone components, `inject()` for dependency injection, signals for component state.
- Use built-in control flow (`@if`, `@for` with `track`), not `*ngIf` or `*ngFor`.
- Reactive forms with validators that mirror the API rules.
- All HTTP calls go through `core/api.service.ts`. Components never call `HttpClient` directly.
- Handle the error path of every subscription and show a user-visible message.
- No `any` and no `$any(...)` in templates; use typed template references instead. Shared types live in `core/models.ts`.
