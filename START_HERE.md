# Start here — Windows + Codex

This is a planning/documentation starter pack, not a runnable application yet. Football Context is a working name. No code, local DB, containers, remote repository or VPS has been created by this pack.

1. Extract the archive into a NEW folder, e.g. `C:\Projects\football-context` (not inside GreenBall360). Ensure `AGENTS.md`, `docs`, `prompts`, `src`, `tests` are directly inside that folder. Keep all nested AGENTS.md files.
2. Open Docker Desktop and wait for the engine to be running (Linux containers). In PowerShell run:
   ```powershell
   docker version
   docker compose version
   docker info --format '{{.OSType}}'
   docker run --rm hello-world
   git --version
   ```
   Docker version should include server and client, OS should be linux, hello-world prints a success message. Git should report version. If missing, install Git for Windows; no VPS, Node install or Supabase needed for the proposed Docker workflow. If Docker fails, resolve it first. Do not stop or prune unrelated containers.
3. Open VS Code > File > Open Folder > choose new project folder. In integrated PowerShell terminal confirm:
   ```powershell
   Get-Location
   Get-ChildItem
   ```
   If not in a Git repo, run `git init` (Codex may also do this if absent). If `git rev-parse --show-toplevel` points at GreenBall360 or another existing repo, stop and use an independent folder outside it.
4. Open Codex in this workspace (not GreenBall360). Start a new session. Open `prompts/01-foundation.md`, copy its full contents into Codex, and submit. It must read the project guidance and preserve the nonempty starter folder. Allow ordinary local file/build actions within this project if requested, but not broad access to other projects or production.
5. When Codex returns the Phase 01 report, inspect the generated README.md and use its exact commands. If the standard files were created, the usual sequence is:
   ```powershell
   # Only if README instructs this and .env does not exist; set local values per README
   Copy-Item .env.example .env
   docker compose up -d --build
   docker compose ps
   ```
   Do not overwrite an existing .env. Expected default: http://localhost:3000 and http://localhost:3000/api/health. Follow the actual README if port/env differs. Use `docker compose logs --tail=100 app` for app logs. Use `docker compose stop` to stop normally; never add `-v` to down or remove volumes unless intentionally resetting disposable data with explicit authorization.
6. Open browser and confirm the foundation page and health response. Paste Codex's full report here, especially versions, test results, actual URLs and blockers. Do not ask Codex to proceed to Phase 02 until the foundation is reviewed.
7. Create a private GitHub repository later if desired; first review `git status`, .gitignore and ensure no .env, credentials or DB/media data tracked. No remote push or VPS required now.

Reference docs: https://docs.docker.com/compose/ ; https://nextjs.org/docs/app/guides/self-hosting ; https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex .
