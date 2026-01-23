import json
import os
import sys

from git import Repo, InvalidGitRepositoryError, NoSuchPathError, GitCommandError


def _emit_success() -> None:
    print(json.dumps({"success": True}))


def _emit_error(code: str, message: str) -> None:
    # Keep output machine-readable and stable for the VS Code extension.
    print(json.dumps({"success": False, "code": code, "message": message}))


def _classify_error_message(msg: str) -> str:
    m = (msg or "").lower()
    if "could not resolve host" in m or "name or service not known" in m or "temporary failure in name resolution" in m:
        return "NO_INTERNET"
    if "failed to connect" in m or "network is unreachable" in m or "connection timed out" in m:
        return "NO_INTERNET"
    # Missing credentials / token prompt situations for HTTPS remotes.
    if "could not read username" in m or "could not read password" in m:
        return "AUTH_MISSING"
    if "authentication failed" in m or "invalid username or password" in m or "permission denied" in m:
        return "AUTH_INVALID"
    if "repository not found" in m:
        return "AUTH_INVALID"
    if "rate limit" in m or "too many requests" in m or "http 429" in m:
        return "RATE_LIMIT"
    if "you are not currently on a branch" in m or "detached head" in m:
        return "GIT_FAILURE"
    return "GIT_FAILURE"


def main() -> int:
    try:
        if len(sys.argv) < 2:
            raise ValueError("Missing file path argument")

        file_path = sys.argv[1]
        commit_message = sys.argv[2] if len(sys.argv) >= 3 else ""

        if not os.path.exists(file_path):
            _emit_error("FILE_MISSING", "Selected file no longer exists. Re-select the file and try again.")
            return 1

        # Requirement: verify current directory is a git repo.
        try:
            repo = Repo(os.getcwd(), search_parent_directories=True)
        except (InvalidGitRepositoryError, NoSuchPathError):
            _emit_error("GIT_FAILURE", "This folder is not a git repository (no .git found). Initialize git and try again.")
            return 1

        repo_root = repo.working_tree_dir
        if not repo_root:
            _emit_error("GIT_FAILURE", "Could not determine the repository root. Try again from within a valid git repo.")
            return 1

        abs_file = os.path.abspath(file_path)
        abs_root = os.path.abspath(repo_root)

        # Ensure file is inside the repo.
        try:
            rel_path = os.path.relpath(abs_file, abs_root)
        except ValueError:
            _emit_error("GIT_FAILURE", "Selected file is not inside this git repository. Choose a file within the repo.")
            return 1

        if rel_path.startswith(".."):
            _emit_error("GIT_FAILURE", "Selected file is not inside this git repository. Choose a file within the repo.")
            return 1

        # Stage ONLY the given file.
        # Works for both new files and modified files.
        repo.index.add([rel_path])

        msg = commit_message.strip() or "Update file"
        repo.index.commit(msg)

        # Push to origin on current branch.
        try:
            branch_name = repo.active_branch.name
        except Exception:
            _emit_error("GIT_FAILURE", "Git is in a detached HEAD state. Check out a branch, then retry.")
            return 1

        try:
            origin = repo.remote(name="origin")
        except Exception:
            _emit_error("GIT_FAILURE", "No 'origin' remote configured. Add a remote and try again.")
            return 1

        try:
            origin.push(branch_name)
        except GitCommandError as e:
            code = _classify_error_message(str(e))
            if code == "NO_INTERNET":
                _emit_error("NO_INTERNET", "No internet connection (or DNS) detected. Check connectivity and retry.")
            elif code == "AUTH_MISSING":
                _emit_error("AUTH_MISSING", "GitHub credentials are missing. Set up git authentication (SSH key or HTTPS credentials) and retry.")
            elif code == "RATE_LIMIT":
                _emit_error("RATE_LIMIT", "GitHub rate limit exceeded. Wait a bit, then retry.")
            elif code == "AUTH_INVALID":
                _emit_error("AUTH_INVALID", "GitHub authentication failed. Re-authenticate your git credentials and retry.")
            else:
                _emit_error("GIT_FAILURE", f"Git push failed: {str(e)}")
            return 1

        _emit_success()
        return 0
    except Exception as e:
        # Last-resort safety net: always emit JSON, never crash the extension parser.
        _emit_error("UNKNOWN", str(e))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

