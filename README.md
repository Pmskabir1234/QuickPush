# Upload to GitHub (MVP)

Right-click a file in VS Code → **Upload to GitHub**.

This MVP:
- stages **only that file**
- commits with your message (or a default)
- pushes to `origin` on the current branch

## Setup

### 1) Install Python dependency

From `upload-to-github-extension/`:

```bash
python -m pip install -r requirements.txt
```

### 2) Install extension dependencies

```bash
npm install
```

### 3) Build

```bash
npm run compile
```

## Run (in VS Code)

1. Open this folder (`upload-to-github-extension/`) in VS Code.
2. Press `F5` to launch the Extension Development Host.
3. In the new VS Code window, right-click a file in a git repo → **Upload to GitHub**.

## Notes / Requirements

- No OAuth, no GitHub API. This uses your existing git setup (SSH/HTTPS credentials).
- The Python script verifies the current directory is inside a git repo (it runs with `cwd` set to the selected file's folder).

