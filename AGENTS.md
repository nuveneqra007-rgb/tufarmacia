# TuFarmacia — Monorepo Unificado (Tienda Clínica + ERP/POS Farmacéutico)

Plataforma integral de farmacia moderna compuesta por:
1. **Tienda Clínica Paciente (B2C):** Catálogo farmacéutico verificable (principio activo DCI, concentración, laboratorio, régimen de venta libre vs receta médica), buscador instantáneo, carrito lateral, checkout y seguimiento de pedidos/facturas.
2. **Consola Operativa Farmacéutica (B2B / POS / ERP):** Punto de venta rápido, gestión de lotes con prioridad **FEFO (First Expired, First Out)**, alertas de caducidad/stock mínimo, órdenes de compra a proveedores, movimientos de kardex, facturación PDF y auditoría por roles (`super_admin`, `admin`, `farmaceutico`, `empleado`, `user`).

## Estructura del Monorepo
- `apps/api`: Backend Node.js + Express + PostgreSQL (18 tablas en 6 dominios) + generación de facturas.
- `apps/web`: Frontend React + Vite + Sistema de Diseño Clínico-Editorial (`tokens.css`).
- `packages/shared`: Constantes de dominio, roles, estados de orden/pago/lote y validadores compartidos 1:1 entre `api` y `web`.
- `.agents/skills/`: Las 4 Skills obligatorias de criterio de diseño de estudio ($10,000 USD):
  1. `anti-generic-design` — Cero plantillas IA, cero emojis como iconos, cero gradientes genéricos.
  2. `ui-ux-pro-max` — Tokens semánticos y arquitectura de densidad dual (Editorial Calmo B2C vs Consola Precisa B2B).
  3. `design-references` — Inspiración estructural en líderes reales (*Alto Pharmacy*, *Aesop*, *Linear*, *Stripe*).
  4. `impeccable-art-director` — Auditoría despiadada con subagentes (`art-director-critic` + `browser` en Móvil `390×844`, Tablet `768×1024` y Desktop `1440×900`) hasta lograr **0 defectos**.

## Reglas de Seguridad y Calidad
- Secretos (`JWT_SECRET`, `DATABASE_URL`) exclusivamente en variables de entorno del servidor (`.env` ignorado en Git; proveer `.env.example`).
- Validación y sanitización estricta en cada endpoint; consultas SQL siempre parametrizadas (`$1, $2`).
- Textos de interfaz y mensajes al usuario siempre en español claro, preciso y profesional.
- Antes de dar cualquier módulo UI por terminado: pasar `node .agents/skills/anti-generic-design/scripts/audit-slop.mjs`, `npm run lint`, `npm run build` y la auditoría de subagentes (`art-director-critic` + `browser`).
