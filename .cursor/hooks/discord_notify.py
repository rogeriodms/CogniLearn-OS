#!/usr/bin/env python3
"""Notifica o Discord quando o agente do Cursor termina (hook `stop`)."""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

MAX_BLOCK = 900
MAX_FILES = 8
FOOTER = "Cursor Stop Hook"
COLORS = {
    "completed": 0x5865F2,
    "error": 0xED4245,
    "aborted": 0xFEE75C,
}


def _read_webhook_from_file(config_path: Path) -> str | None:
    if not config_path.is_file():
        return None
    for line in config_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("CURSOR_DISCORD_WEBHOOK="):
            value = line.split("=", 1)[1].strip().strip('"').strip("'")
            if value:
                return value
    return None


def _webhook_config_candidates() -> list[Path]:
    seen: set[Path] = set()
    candidates: list[Path] = []

    def add(path: Path) -> None:
        resolved = path.expanduser().resolve()
        if resolved in seen:
            return
        seen.add(resolved)
        candidates.append(resolved)

    add(Path.home() / ".cursor" / "discord-webhook.env")

    for env_key in ("CURSOR_PROJECT_DIR", "CLAUDE_PROJECT_DIR", "PWD"):
        raw = os.environ.get(env_key, "").strip()
        if raw:
            add(Path(raw) / ".cursor" / "discord-webhook.env")

    for start in (Path.cwd(), Path(__file__).resolve().parent):
        for parent in (start, *start.parents):
            if parent == parent.parent:
                break
            add(parent / ".cursor" / "discord-webhook.env")
            if parent.name == ".cursor":
                add(parent / "discord-webhook.env")

    return candidates


def load_webhook_url() -> str | None:
    env_url = os.environ.get("CURSOR_DISCORD_WEBHOOK", "").strip()
    if env_url:
        return env_url

    for config_path in _webhook_config_candidates():
        value = _read_webhook_from_file(config_path)
        if value:
            return value
    return None


def truncate(text: str, max_len: int = MAX_BLOCK) -> str:
    if len(text) <= max_len:
        return text
    return text[: max_len - 3] + "..."


def to_code_block(text: str) -> str:
    safe = truncate(text).replace("```", "'''")
    return f"```\n{safe}\n```"


def extract_user_query(text: str) -> str:
    match = re.search(r"<user_query>\s*([\s\S]*?)\s*</user_query>", text, re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return text.strip()


def read_transcript_context(transcript_path: str | None) -> tuple[str, str]:
    if not transcript_path:
        return "Não identificado", "Resumo indisponível"

    path = Path(transcript_path)
    if not path.is_file():
        return "Não identificado", "Resumo indisponível"

    last_user = "Não identificado"
    last_assistant = "Resumo indisponível"

    try:
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                parsed = json.loads(line)
            except json.JSONDecodeError:
                continue

            role = parsed.get("role")
            chunks = (parsed.get("message") or {}).get("content") or []
            parts = [
                chunk.get("text", "")
                for chunk in chunks
                if chunk.get("type") == "text" and isinstance(chunk.get("text"), str)
            ]
            text = "\n".join(parts).replace("[REDACTED]", "").strip()
            if not text:
                continue

            if role == "user":
                last_user = extract_user_query(text)
            elif role == "assistant" and "tool_use" not in text:
                last_assistant = text
    except OSError:
        pass

    return last_user, last_assistant


def read_auto_commit_result(project_dir: str | None) -> dict | None:
    if not project_dir:
        return None
    path = Path(project_dir) / ".cursor" / "hooks" / ".last_auto_commit.json"
    if not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def format_auto_commit_field(result: dict | None) -> str | None:
    if not result:
        return None
    if result.get("skipped") and result.get("reason") == "sem alterações pendentes":
        return "Nenhum commit necessário (working tree limpo)"
    if result.get("committed"):
        branch = result.get("branch") or "?"
        short_hash = result.get("commit_hash") or "?"
        msg = result.get("commit_message") or ""
        push_line = "✅ push concluído" if result.get("pushed") else "⚠️ push não realizado"
        if result.get("error"):
            push_line = f"⚠️ {truncate(str(result['error']), 200)}"
        return f"`{short_hash}` em `{branch}`\n{msg}\n{push_line}"
    reason = result.get("reason") or "sem ação"
    return f"⏭️ {reason}"


def git_diff_summary(project_dir: str | None) -> tuple[str, str]:
    if not project_dir:
        return "Sem alterações detectadas", ""

    root = Path(project_dir)
    if not (root / ".git").exists():
        return "Repositório git não encontrado", ""

    try:
        stat = subprocess.run(
            ["git", "-C", str(root), "diff", "--stat", "HEAD"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        porcelain = subprocess.run(
            ["git", "-C", str(root), "status", "--porcelain"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return "Não foi possível ler o git diff", ""

    files = [line[3:].strip() for line in porcelain.stdout.splitlines() if line.strip()]
    changed_count = len(files)

    if changed_count == 0 and not stat.stdout.strip():
        return "Nenhuma alteração pendente no git", ""

    added = removed = 0
    for line in stat.stdout.splitlines():
        match = re.search(r"(\d+)\s+insertion", line)
        if match:
            added += int(match.group(1))
        match = re.search(r"(\d+)\s+deletion", line)
        if match:
            removed += int(match.group(1))

    summary = f"**{changed_count}** arquivo(s)"
    if added or removed:
        summary += f" · `+{added}` / `-{removed}`"

    visible = files[:MAX_FILES]
    file_block = "\n".join(visible)
    if len(files) > MAX_FILES:
        file_block += f"\n… e mais {len(files) - MAX_FILES} arquivo(s)"

    return summary, truncate(file_block, 1000)


def status_label(status: str) -> str:
    return {
        "completed": "🟢 Agente concluiu",
        "error": "🔴 Erro no agente",
        "aborted": "🟡 Execução cancelada",
    }.get(status, f"ℹ️ {status}")


def title_for(status: str) -> str:
    return {
        "completed": "💬 Chat concluído",
        "error": "❌ Erro no agente",
        "aborted": "⚠️ Agente interrompido",
    }.get(status, "Cursor — evento stop")


def post_webhook(url: str, payload: dict) -> None:
    data = json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "cursor-discord-stop-hook/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        response.read()


def main() -> int:
    try:
        hook_input = json.load(sys.stdin)
    except json.JSONDecodeError:
        hook_input = {}

    status = str(hook_input.get("status") or "completed")
    notify_on = os.environ.get("CURSOR_DISCORD_NOTIFY_ON", "completed,error,aborted")
    allowed = {item.strip() for item in notify_on.split(",") if item.strip()}
    if status not in allowed:
        return 0

    webhook_url = load_webhook_url()
    if not webhook_url:
        print("[discord_notify] Webhook não configurado.", file=sys.stderr)
        return 0

    project_dir = os.environ.get("CURSOR_PROJECT_DIR") or os.environ.get("CLAUDE_PROJECT_DIR")
    project_name = Path(project_dir).name if project_dir else "Cursor"
    transcript_path = os.environ.get("CURSOR_TRANSCRIPT_PATH")

    requested, delivered = read_transcript_context(transcript_path)
    auto_commit = read_auto_commit_result(project_dir)
    diff_stats, file_list = git_diff_summary(project_dir)

    fields = [
        {"name": "📁 Projeto", "value": project_name, "inline": True},
        {"name": "📊 Status", "value": status_label(status), "inline": True},
        {"name": "📋 O que foi pedido", "value": to_code_block(requested), "inline": False},
        {"name": "✅ O que foi entregue", "value": to_code_block(delivered), "inline": False},
    ]

    commit_field = format_auto_commit_field(auto_commit)
    if commit_field:
        fields.append(
            {"name": "🔀 Git (auto commit/push)", "value": commit_field, "inline": False}
        )
    else:
        fields.append(
            {"name": "📝 Alterações no código", "value": diff_stats, "inline": False}
        )
        if file_list:
            fields.append(
                {
                    "name": "📂 Arquivos alterados",
                    "value": f"```\n{file_list}\n```",
                    "inline": False,
                }
            )

    if auto_commit and auto_commit.get("files"):
        committed_files = "\n".join(auto_commit["files"][:MAX_FILES])
        extra = len(auto_commit["files"]) - MAX_FILES
        if extra > 0:
            committed_files += f"\n… e mais {extra} arquivo(s)"
        fields.append(
            {
                "name": "📂 Arquivos no commit",
                "value": f"```\n{committed_files}\n```",
                "inline": False,
            }
        )
    elif file_list and not commit_field:
        pass  # já incluído acima

    payload = {
        "embeds": [
            {
                "title": title_for(status),
                "description": "Notificação enviada pelo hook nativo `stop` do Cursor.",
                "color": COLORS.get(status, COLORS["completed"]),
                "fields": fields,
                "footer": {"text": FOOTER},
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ]
    }

    try:
        post_webhook(webhook_url, payload)
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        print(f"[discord_notify] Falha ao enviar webhook: {error}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
