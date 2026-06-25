#!/usr/bin/env python3
"""Commit e push automáticos na branch atual quando o agente termina (hook `stop`)."""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

RESULT_FILE = ".cursor/hooks/.last_auto_commit.json"
MAX_MSG_LEN = 72

# Nunca incluir no stage (mesmo que não estejam no .gitignore)
PROTECTED_PATHS = (
    ".cursor/discord-webhook.env",
    ".cursor/auto-commit.env",
    ".cursor/hooks/.last_auto_commit.json",
    ".env",
)


def load_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def load_config(project_dir: Path) -> dict[str, str]:
    config: dict[str, str] = {
        "CURSOR_AUTO_COMMIT": "1",
        "CURSOR_AUTO_PUSH": "1",
        "CURSOR_AUTO_COMMIT_ON": "completed",
        "CURSOR_AUTO_COMMIT_PREFIX": "chore",
    }
    for key in list(config):
        env_val = os.environ.get(key, "").strip()
        if env_val:
            config[key] = env_val

    for env_path in (
        project_dir / ".cursor" / "auto-commit.env",
        Path.home() / ".cursor" / "auto-commit.env",
    ):
        for key, value in load_env_file(env_path).items():
            config[key] = value
    return config


def run_git(root: Path, *args: str, timeout: int = 60) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", "-C", str(root), *args],
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )


def extract_user_query(text: str) -> str:
    match = re.search(r"<user_query>\s*([\s\S]*?)\s*</user_query>", text, re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return text.strip()


def commit_subject_from_transcript(transcript_path: str | None) -> str:
    if not transcript_path:
        return "alterações do agente Cursor"

    path = Path(transcript_path)
    if not path.is_file():
        return "alterações do agente Cursor"

    last_user = "alterações do agente Cursor"
    try:
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                parsed = json.loads(line)
            except json.JSONDecodeError:
                continue
            if parsed.get("role") != "user":
                continue
            chunks = (parsed.get("message") or {}).get("content") or []
            parts = [
                chunk.get("text", "")
                for chunk in chunks
                if chunk.get("type") == "text" and isinstance(chunk.get("text"), str)
            ]
            text = "\n".join(parts).replace("[REDACTED]", "").strip()
            if text:
                last_user = extract_user_query(text)
    except OSError:
        pass

    subject = re.sub(r"\s+", " ", last_user).strip()
    subject = subject.split("\n")[0].strip()
    if len(subject) > MAX_MSG_LEN:
        subject = subject[: MAX_MSG_LEN - 3].rstrip() + "..."
    return subject or "alterações do agente Cursor"


def has_changes(root: Path) -> bool:
    result = run_git(root, "status", "--porcelain")
    return bool(result.stdout.strip())


def stage_changes(root: Path) -> tuple[bool, str]:
    add = run_git(root, "add", "-A")
    if add.returncode != 0:
        return False, add.stderr.strip() or "git add falhou"

    for protected in PROTECTED_PATHS:
        run_git(root, "reset", "HEAD", "--", protected)

    staged = run_git(root, "diff", "--cached", "--name-only")
    if not staged.stdout.strip():
        return False, "nada para commitar após exclusões de segurança"
    return True, staged.stdout.strip()


def write_result(project_dir: Path, payload: dict) -> None:
    out = project_dir / RESULT_FILE
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> int:
    try:
        hook_input = json.load(sys.stdin)
    except json.JSONDecodeError:
        hook_input = {}

    status = str(hook_input.get("status") or "completed")
    project_raw = os.environ.get("CURSOR_PROJECT_DIR") or os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
    project_dir = Path(project_raw).resolve()

    result: dict = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": status,
        "project": project_dir.name,
        "committed": False,
        "pushed": False,
        "skipped": True,
        "reason": "",
        "branch": "",
        "commit_hash": "",
        "commit_message": "",
        "files": [],
        "error": "",
    }

    if not (project_dir / ".git").is_dir():
        result["reason"] = "repositório git não encontrado"
        write_result(project_dir, result)
        return 0

    config = load_config(project_dir)
    allowed = {s.strip() for s in config["CURSOR_AUTO_COMMIT_ON"].split(",") if s.strip()}

    if config.get("CURSOR_AUTO_COMMIT", "1") not in ("1", "true", "yes", "on"):
        result["reason"] = "CURSOR_AUTO_COMMIT desativado"
        write_result(project_dir, result)
        return 0

    if status not in allowed:
        result["reason"] = f"status '{status}' não está em CURSOR_AUTO_COMMIT_ON"
        write_result(project_dir, result)
        return 0

    if not has_changes(project_dir):
        result["reason"] = "sem alterações pendentes"
        write_result(project_dir, result)
        return 0

    staged_ok, staged_info = stage_changes(project_dir)
    if not staged_ok:
        result["reason"] = staged_info
        write_result(project_dir, result)
        return 0

    branch = run_git(project_dir, "branch", "--show-current").stdout.strip() or "HEAD"
    prefix = config.get("CURSOR_AUTO_COMMIT_PREFIX", "chore").strip() or "chore"
    subject = commit_subject_from_transcript(os.environ.get("CURSOR_TRANSCRIPT_PATH"))
    commit_message = f"{prefix}: {subject}\n\nAuto-commit pelo hook stop do Cursor."

    commit = run_git(project_dir, "commit", "-m", commit_message)
    if commit.returncode != 0:
        result["skipped"] = False
        result["error"] = commit.stderr.strip() or commit.stdout.strip() or "git commit falhou"
        write_result(project_dir, result)
        print(f"[auto_commit_push] {result['error']}", file=sys.stderr)
        return 0

    hash_out = run_git(project_dir, "rev-parse", "--short", "HEAD").stdout.strip()
    files = [line.strip() for line in staged_info.splitlines() if line.strip()]

    result.update(
        {
            "skipped": False,
            "committed": True,
            "branch": branch,
            "commit_hash": hash_out,
            "commit_message": commit_message.split("\n")[0],
            "files": files[:12],
            "reason": "commit criado",
        }
    )

    if config.get("CURSOR_AUTO_PUSH", "1") not in ("1", "true", "yes", "on"):
        result["reason"] = "commit criado; push desativado (CURSOR_AUTO_PUSH=0)"
        write_result(project_dir, result)
        return 0

    push = run_git(project_dir, "push", "-u", "origin", branch, timeout=120)
    if push.returncode != 0:
        result["error"] = push.stderr.strip() or push.stdout.strip() or "git push falhou"
        result["reason"] = "commit criado; push falhou"
        write_result(project_dir, result)
        print(f"[auto_commit_push] push falhou: {result['error']}", file=sys.stderr)
        return 0

    result["pushed"] = True
    result["reason"] = f"commit e push em `{branch}`"
    write_result(project_dir, result)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
