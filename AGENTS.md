# Repository guidance

- For Spark work, read and follow `SPARK.md` first.
- For Presales work, read and follow `PRESALES.md` first.
- For the public marketing-site assistant, read and follow `WEBSITE_AI.md` first.
- Read `README.md` for the architecture and release procedure. See `docs/SEO.md`
  for public content and search. Keep the three areas independent. Change only
  the documents affected by a task.
- Put shared infrastructure in `lib/server` and cross-product health checks in
  `lib/operations`. Keep business rules and authorization in each product.
  Always check access where data is read or changed, even behind `proxy.ts`.
- Test locally before release. Pushing to `main` deploys to production on Vercel.
  Only release when requested. Verify the commit, www.ereteam.com and affected
  flows after deployment. Report provider outages separately.
- Preserve unrelated and user-owned worktree changes.

- Public marketing copy and assistant responses must not claim or promise
  certifications, attestations, accreditations, or guaranteed regulatory
  compliance for Ereteam, its team, services, or products. Do not imply
  certification readiness or future certification; describe product functions
  and discuss project requirements without promising certification outcomes.
