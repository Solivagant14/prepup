# Releasing

How a change travels from a pull request to prepup.site, and how to undo it. Everything runs on free plans: GitHub Actions, Vercel Hobby and two Supabase Free projects.

```
pull request ──► CI + Vercel preview (staging database)
      │ merge
      ▼
   main ──► staging.prepup.site (staging database, migrated by "Staging")
      │ run "Release"
      ▼
 production ──► prepup.site (production database) + tag vX.Y.Z + release notes
```

| Where | Code | Database | Updated by |
|---|---|---|---|
| Preview | the pull request | staging | Vercel, on every push to a pull request |
| Staging | `main` | staging | Vercel and the **Staging** workflow, on every merge |
| Production | the `production` branch | production | the **Release** workflow only |

Vercel deploys prepup.site from the `production` branch. Nobody pushes to it by hand; the Release workflow moves it.

## Ship a release

1. Check staging.prepup.site works with what's on `main`.
2. In GitHub: **Actions → Release → Run workflow**.
3. Pick `bump`: `patch` for fixes, `minor` for features, `major` for a change that breaks connectors or self-hosters. Pick `stage`: `none` for a stable release, or `beta` / `rc` for a pre-release. Leave `ref` as `main`.

The workflow then:

1. backs up the production database (it stops if this fails),
2. runs migrations on production,
3. tags the commit `vX.Y.Z`,
4. moves `production` to the commit, which Vercel deploys,
5. waits until `/health` reports that commit, then checks the connector answers and the version,
6. publishes release notes built from the merged pull requests.

The tag comes before the deploy so the build can report it: `scripts/app-version.mjs` asks GitHub which tag points at the commit being built, and bakes it in as the version the connector and `/health` show. Staging and previews have no tag, so they show branch and commit (`main-c8c9f08`). If a release fails after tagging, the tag stays: production may already run that commit. The next run takes the next number.

### Version names

Versions follow [SemVer](https://semver.org): `MAJOR.MINOR.PATCH`. Raising one number resets the ones after it (`1.4.2` + minor = `1.5.0`). The workflow works the next number out with `scripts/next-version.mjs`.

A pre-release adds a stage and a count: `v1.0.0-beta.1`. Pre-releases are marked **Pre-release** on GitHub, and they sort before their stable version (`alpha` < `beta` < `rc` < stable).

| You run | Latest tags | You get |
|---|---|---|
| `major` + `beta` | none | `v1.0.0-beta.1` (the first release) |
| any bump + `beta` | `v1.0.0-beta.1` | `v1.0.0-beta.2`: an open line continues |
| any bump + `rc` | `v1.0.0-beta.2` | `v1.0.0-rc.1` (no going back to beta) |
| any bump + `none` | `v1.0.0-rc.1` | `v1.0.0`: the line finishes |
| `minor` + `none` | `v1.0.0` | `v1.1.0` |
| `minor` + `beta` | `v1.0.0` | `v1.1.0-beta.1` |

## Roll back

- **Fastest:** Vercel → Deployments → the previous production deployment → **Instant Rollback**. On Hobby this goes back one deployment.
- **To any version:** run **Release** with `ref` set to its tag, e.g. `v1.0.0-beta.1`. It moves `production` back to that tag without migrating or tagging.

Neither touches the database. That's safe because migrations only add things (next section). If data itself went wrong, restore a backup ([Backups](backups.md)).

## Migrations: expand, then contract

Release migrates the database **before** the new code is live, and a rollback leaves the database as it is. So for a while the old code runs against the new schema, and every migration must keep it working:

- **Fine:** new tables, new nullable columns, new columns with a default, new indexes.
- **Not in one step:** dropping or renaming a column or table, changing a type, making a column `NOT NULL`, adding a constraint to existing data.

Do those in two releases: first ship code that no longer needs the old shape; in a later release, remove it. CI runs `scripts/check-migrations.mjs` on new migrations and fails on the risky statements above. If you've made sure it is safe (for example, the code stopped using the column a release ago), add the label `breaking-migration` to the pull request.

## Staging

Staging holds test data only. Three workflows look after it, and each refuses to run if its secret points at the production project:

- **Staging** runs main's migrations after every merge, waits until staging.prepup.site runs the new commit, then comments on the merged pull request with the link to test it.
- **Staging - try a PR's migrations** applies a pull request's SQL files (with main's code) so its preview works before merging.
- **Staging reset** (type `reset staging` to confirm) drops PrepUp's tables and rebuilds them from `main`. Use it after trying migrations you didn't merge. Sign-in accounts are kept.

Supabase pauses a free project after 7 days without use; open the dashboard and restore it if staging stops answering.

## Secrets and settings

GitHub → Settings → Secrets and variables → Actions:

| Name | Kind | What |
|---|---|---|
| `BACKUP_DATABASE_URL` | secret | Production session pooler URL (port 5432). Used by backups and Release. |
| `BACKUP_PASSPHRASE` | secret | Encrypts backups. Keep a copy outside GitHub. |
| `STAGING_DATABASE_URL` | secret | Staging session pooler URL (port 5432). |
| `PRODUCTION_URL` | variable, optional | Defaults to `https://prepup.site`. |

Vercel keeps separate values per environment: Production gets the production database and Supabase keys, Preview gets staging's. `main` has no environment of its own on Hobby; it uses Preview.
