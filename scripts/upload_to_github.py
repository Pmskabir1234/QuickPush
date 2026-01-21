import json
import os
import sys

from git import Repo, InvalidGitRepositoryError, NoSuchPathError, GitCommandError


def main() -> int:
    try:
        if len(sys.argv) < 2:
            raise ValueError("Missing file path argument")

        file_path = sys.argv[1]
        commit_message = sys.argv[2] if len(sys.argv) >= 3 else ""

        # Requirement: verify current directory is a git repo.
        try:
            repo = Repo(os.getcwd(), search_parent_directories=True)
        except (InvalidGitRepositoryError, NoSuchPathError):
            raise RuntimeError("Current directory is not a git repository")

        repo_root = repo.working_tree_dir
        if not repo_root:
            raise RuntimeError("Could not determine repository root")

        abs_file = os.path.abspath(file_path)
        abs_root = os.path.abspath(repo_root)

        # Ensure file is inside the repo.
        try:
            rel_path = os.path.relpath(abs_file, abs_root)
        except ValueError:
            raise RuntimeError("File is not inside this git repository")

        if rel_path.startswith(".."):
            raise RuntimeError("File is not inside this git repository")

        # Stage ONLY the given file.
        # Works for both new files and modified files.
        repo.index.add([rel_path])

        msg = commit_message.strip() or "Update file"
        repo.index.commit(msg)

        # Push to origin on current branch.
        branch_name = repo.active_branch.name  # will error if detached; that's OK for MVP
        origin = repo.remote(name="origin")
        origin.push(branch_name)

        print(json.dumps({"success": True}))
        return 0
    except (GitCommandError, Exception) as e:
        print(json.dumps({"success": False, "error": str(e)}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

