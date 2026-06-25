# CogniLearn OS

Sistema Operacional Cognitivo para Aprendizado — framework offline-first com IA local.

## Estrutura

```
apps/mobile/          # App Expo (MVP inglês)
core/                 # Engines (shared, memory, learning, rag, ai-runtime, agents…)
sdk/react-native/     # SDK mobile com DI e hooks
knowledge-packs/      # Conteúdo (english MVP)
docs/                 # Documentação Fase 1 + Fase 2
```

## Requisitos

- Node.js ≥ 20
- pnpm 9.12+

## Comandos

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
pnpm typecheck

# App mobile
cd apps/mobile && pnpm dev
```

## Documentação

- [Índice geral](docs/README.md)
- [Fase 2 — Engenharia](docs/phase2/README.md)
- [Guia Cursor (implementação)](docs/phase2/M15_Cursor_Development_Guide/00_README.md)

## Stack MVP

- Qwen3 4B (GGUF) + llama.cpp — runtime mock em dev
- SQLite + Drizzle
- React Native + Expo 52
- Turborepo + TypeScript
