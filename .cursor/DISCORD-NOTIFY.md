# Notificação Discord + Auto Commit/Push (hook `stop`)

Quando o agente do Cursor termina, os hooks em `.cursor/hooks.json` executam **nesta ordem**:

1. **`auto_commit_push.py`** — commit e push na branch atual (se houver alterações)
2. **`discord_notify.py`** — embed no Discord com resumo, commit e estado do push

## Configurar Discord

1. No Discord: **Definições do canal → Integrações → Webhooks → Novo webhook** — copie a URL.

2. Escolha **uma** opção:

   **Por projeto** (recomendado para o time):
   ```bash
   cp .cursor/discord-webhook.env.example .cursor/discord-webhook.env
   # Edite e cole a URL em CURSOR_DISCORD_WEBHOOK=
   ```

   **Global** (todos os projetos na máquina):
   ```bash
   cp .cursor/discord-webhook.env.example ~/.cursor/discord-webhook.env
   # Edite ~/.cursor/discord-webhook.env
   ```

   **Variável de ambiente** (prioridade máxima):
   ```bash
   export CURSOR_DISCORD_WEBHOOK="https://discord.com/api/webhooks/..."
   ```

3. Torne os scripts executáveis (se ainda não estiverem):
   ```bash
   chmod +x .cursor/hooks/discord_notify.py .cursor/hooks/auto_commit_push.py
   ```

4. (Opcional) Auto commit/push — copie e ajuste:
   ```bash
   cp .cursor/auto-commit.env.example .cursor/auto-commit.env
   # CURSOR_AUTO_COMMIT=1  CURSOR_AUTO_PUSH=1  (padrão)
   ```

5. Reinicie o Cursor ou guarde `.cursor/hooks.json` — confira em **Settings → Hooks**.

## Testar

```bash
chmod +x .cursor/hooks/discord_notify.py .cursor/hooks/auto_commit_push.py

# Simular stop com commit + Discord
CURSOR_PROJECT_DIR="$(pwd)" \
CURSOR_TRANSCRIPT_PATH="" \
echo '{"status":"completed"}' | .cursor/hooks/auto_commit_push.py

CURSOR_PROJECT_DIR="$(pwd)" \
CURSOR_TRANSCRIPT_PATH="" \
CURSOR_DISCORD_WEBHOOK="https://discord.com/api/webhooks/..." \
echo '{"status":"completed"}' | .cursor/hooks/discord_notify.py
```

Ou peça uma tarefa simples ao agente e verifique o canal Discord ao terminar.

## Depuração

- **Settings → Hooks** — o hook `stop` deve aparecer (pode haver um global em `~/.cursor/hooks.json` e outro no projeto).
- **View → Output → Hooks** — erros do script (webhook em falta, rede, etc.).
- O script **nunca bloqueia** o agente (sempre `exit 0`).

### Não recebi notificação

1. **Hook global vs projeto**: o Cursor executa hooks de `~/.cursor/hooks.json` a partir de `~/.cursor/`, **sem** `CURSOR_PROJECT_DIR`. Se o webhook estiver só em `.cursor/discord-webhook.env` do projeto, o hook global imprime `Webhook não configurado` e não envia nada. Solução: copiar o webhook para `~/.cursor/discord-webhook.env` **ou** usar só o hook do projeto.
2. **Teste manual** (simula o hook global):
   ```bash
   cd ~/.cursor && echo '{"status":"completed"}' | ./hooks/discord_notify.py
   ```
   Não deve aparecer `Webhook não configurado` no stderr.
3. **Reiniciar o Cursor** após criar ou alterar `hooks.json`.

## Opcional

- Filtrar status Discord: `CURSOR_DISCORD_NOTIFY_ON=completed,error` (padrão: `completed,error,aborted`).
- Desativar auto commit: `CURSOR_AUTO_COMMIT=0` em `.cursor/auto-commit.env`.
- Desativar só push: `CURSOR_AUTO_PUSH=0`.
- Prefixo do commit: `CURSOR_AUTO_COMMIT_PREFIX=docs|feat|fix|chore`.
