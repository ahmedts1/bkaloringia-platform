# Supabase performance/security migration

The front-end in this project is backward-compatible and can be deployed before or after the database migration. For the full security and request-reduction benefits, run `performance-security.sql` once from **Supabase Dashboard → SQL Editor**.

The migration adds indexes for the busiest lookups, server-side quiz loading/grading, protected lesson-content RPCs, one-call lesson completion/progress updates, and restrictive RLS rules that stop direct reads from exposing quiz answers or paid lesson rows.

Before running it on production, take a Supabase database backup/snapshot. The SQL is idempotent, but the RLS section intentionally tightens read access. After running it, test: admin question management, teacher lesson management, a free lesson while logged out, a paid lesson as an enrolled student, and a quiz attempt as a student.

If your production database has custom policies or table/column names that differ from this project, review the final RLS section before execution. The JavaScript falls back to the old behavior only when an RPC is missing; once the migration exists, the secure RPC path is used automatically.
