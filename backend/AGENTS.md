# Backend instructions

Apply the root `AGENTS.md` as well as these rules. Check package manifests and lockfiles for installed NestJS and Prisma versions.

- Use Prisma as the only database access layer; do not introduce TypeORM.
- Validate DTOs with `class-validator` and `class-transformer`.
- Use Passport strategies for authentication: local, JWT, and Google.
- Use Jest for backend tests.
