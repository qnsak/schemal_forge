# Route Change Checklist

- [ ] Update route definitions (`web/src/routes.tsx`).
- [ ] Keep legacy redirects if old URLs may exist.
- [ ] Update all `Link to="..."` references.
- [ ] Update all `useParams({ from: ... })` references.
- [ ] Update page-level back links and breadcrumbs.
- [ ] Update related tests and route assumptions.
- [ ] Run `./.codex/scripts/verify.sh quick`.
- [ ] Update `README.md` route documentation.
- [ ] Add a `docs/development-log.md` entry.
