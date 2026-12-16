# Permanent hosting preparation

Status: deployment files and startup flow are prepared and locally tested. No Render service has been provisioned, no billing has started, and no existing personal database has been uploaded. The existing Cloudflare URL remains a temporary connection to the Mac until a real deployment and data cutover are completed.

## Proposed deployment

A single Docker web service runs Next.js standalone and FastAPI. The API binds only to loopback; the public Node server proxies API requests. `render.yaml` provisions the 0.5c-512mb paid compute plan and a 1 GB persistent disk mounted at `/var/data`. SQLite is stored at `/var/data/flexai/flexai.db`. One instance and one API worker are intentional for this small deployment. The startup manager applies migrations before launching either service, enforces secure cookies and the exact public HTTPS origin, and shuts down both services if either exits. `/api/health` checks the complete proxy path.

Render supplies `RENDER_EXTERNAL_URL`; a custom domain can instead be configured with `APP_URL=https://your-domain`. Plain HTTP, credential-bearing URLs, paths, fragments and queries are rejected as production origins. Model files stay on the frontend, and video processing still happens in the browser. The required model/runtime licenses are copied into the image's public `/licenses/` directory.

At the December 14, 2026 pricing check, the proposed base cost is $7/month for compute plus $0.25/month for 1 GB disk, before taxes and extra usage. See https://render.com/pricing.md. No paid resource should be created until the account owner approves this plan.

## Publish and migrate

1. Install and connect the Render integration and select the intended workspace. A linked source repository or published container image is required. Keep the existing database and `.env` files out of source control; `.dockerignore` excludes them from the image.
2. Review the Docker deployment and billing plan. Use the app directory as the repository/build context and `render.yaml` as the blueprint. Wait for a successful image build and health check before treating the service as deployed.
3. To preserve existing accounts and data, obtain permission to transfer the existing FlexAI database to Render. Pause writes during cutover, then create a consistent private snapshot with `python scripts/backup-database.py data/flexai.db /private/tmp/flexai-migration.db`. The backup tool handles WAL correctly, checks integrity and refuses to overwrite a destination. This is not a public or repository artifact.
4. Transfer that snapshot through authenticated administrative access to the persistent disk with the cloud app stopped. Place it at `/var/data/flexai/flexai.db`, then start the app so migrations run. Verify existing-account sign-in, history, custom exercises and community data before switching users to the permanent URL. Do not transfer a stale snapshot after users have begun writing to the cloud database.
5. Open the permanent HTTPS URL from a phone with the Mac shut down. Verify camera permissions and target-device behavior there, then retire the temporary tunnel. Configure SMTP separately if password-reset email is needed.

## Local validation

- Next.js production build, TypeScript and standalone output passed.
- `scripts/check-hosting.py` ran the actual startup manager against throwaway data and loopback ports, checking migrations, the frontend page and JS chunk, a pose-model asset, registration, secure-cookie issuance, authenticated access, community feed and rejected untrusted origins.
- Restarting both services preserved the test account and session in SQLite. Shutdown stopped both child processes. Temporary data was removed.
- `scripts/backup-database.py` passed a disposable WAL-database backup and 0600-permission check without modifying the source.
- Docker is not installed in the current environment. The complete Linux container image has not been built/run here, and Render deployment, capacity and phone camera behavior are still unverified. Do not claim permanent hosting is live until those checks complete.
