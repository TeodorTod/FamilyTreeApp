# Frontend instructions

Apply the root `AGENTS.md` as well as these rules. Check package manifests and lockfiles for installed Angular, PrimeNG, and theme versions.

## Angular and state

- Use standalone components only; do not generate NgModules or specify `standalone: true` in decorators. Lazy-load feature routes.
- Use `inject()` instead of constructor injection. Design services around one responsibility; use `providedIn: 'root'` for singleton services.
- Keep components small and focused. Use `input()` and `output()` instead of decorators, and set `changeDetection: ChangeDetectionStrategy.OnPush`.
- Use signals for local component state and `computed()` for derived state. Keep transformations pure and predictable; use `update` or `set`, not `mutate`. Avoid NgRx or other external state libraries unless explicitly requested.
- Clean up subscriptions with `takeUntilDestroyed()` or `takeUntil`.
- Put host bindings in the component or directive `host` object; do not use `@HostBinding` or `@HostListener`.
- Use `NgOptimizedImage` for static images; inline base64 images are unsupported by it.

## Templates and UI

- Use native `@if`, `@for`, and `@switch` control flow, not their structural-directive equivalents. Use the async pipe for observables.
- Use `class` and `style` bindings, not `ngClass` or `ngStyle`.
- Use `@ngx-translate/core` keys for UI text; do not hardcode Bulgarian text.
- Use PrimeNG APIs compatible with the installed version and `@primeng/themes` conventions.
- Keep templates simple. Prefer inline templates for small components and reactive forms over template-driven forms.

## Family tree and testing

- Use Cytoscape with cytoscape-dagre for graph layout. Do not introduce alternative graph libraries unless explicitly requested. Avoid unnecessary Cytoscape reinitialization; update elements and layout efficiently.
- The current graph uses Cytoscape's `preset` layout in `src/app/features/home/home.component.ts`, conflicting with the Dagre requirement. Do not silently resolve this architectural conflict.
- Use Playwright for E2E tests, not Cypress.
