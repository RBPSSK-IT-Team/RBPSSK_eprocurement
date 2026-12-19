# PDF Project — Bootstrap-first UI refactor

This refactor is design-only. Existing Angular/TypeScript business logic, API services, routes and backend contracts were not intentionally changed.

## What changed
- Bootstrap 5 added as the primary UI framework.
- Shared design tokens added in `src/styles.scss`.
- Main shell, header and sidebar were simplified and made responsive.
- Common forms, tables and action buttons now receive Bootstrap utility/component classes.
- Common cards/page surfaces use Bootstrap card/layout utilities.
- Mobile and tablet breakpoints were tightened without changing application logic.

## Install
From `pdf-frontend`:

```bash
npm install
npm start
```

Bootstrap is declared in `package.json`, so `npm install` will install it.
