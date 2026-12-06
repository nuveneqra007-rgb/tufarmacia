# TuFarmacia — Monorepo Unificado

Sistema integral de farmacia clínica que unifica la **Tienda Paciente (B2C)**, la **Consola Operativa Farmacéutica / POS / Inventario FEFO (B2B)** y la **API REST + PostgreSQL (18 tablas)** en un solo repositorio.

## Estructura
- `apps/web` — Aplicación web React + Vite (puerto `3000`, proxy `/api` → `4000`).
- `apps/api` — API Express + PostgreSQL + JWT + facturación PDF (puerto `4000`).
- `packages/shared` — Contratos de dominio compartidos (`@tufarmacia/shared`): roles, estados, semáforo FEFO e iconografía clínica sin emojis.
- `.agents/skills` — 4 Skills de criterio de diseño profesional (`anti-generic-design`, `ui-ux-pro-max`, `design-references`, `impeccable-art-director`).

## Comandos principales
```bash
npm install          # Instala todos los workspaces
npm run dev          # Levanta API (4000) + Web (3000) juntos
npm run dev:web      # Solo frontend
npm run dev:api      # Solo backend
npm run verify       # Tests + check API + lint + build + auditoría anti-genérica
```
