# TuFarmacia — Plataforma Integral de Farmacia Clínica (B2C + ERP/POS)

Monorepo Full-Stack que unifica una **Botica Digital para Pacientes (B2C)**, una **Consola Operativa Farmacéutica con POS e Inventario FEFO (B2B)** y una **API REST endurecida sobre PostgreSQL (Supabase)** en una sola arquitectura de producción.

- **Aplicación en producción (Vercel):** https://tufarmacia-01.vercel.app/
- **API en producción (Render):** https://tufarmacia-api.onrender.com/health
- **Base de datos:** Supabase PostgreSQL (21 tablas relacionales con RLS)

---

## Qué problema resuelve TuFarmacia

En muchas farmacias y comercios de salud, la venta en línea y la operación interna viven desconectadas:

1. **Desfase de inventario en tiempo real:** los pacientes compran medicamentos agotados o sin control de existencia real en mostrador.
2. **Riesgo sanitario por caducidad:** el control manual de lotes dificulta aplicar **FEFO** (*First Expired, First Out*), aumentando el riesgo de despachar medicamentos próximos a vencer o vencidos.
3. **Falta de control sobre recetas médicas (Rx):** los flujos de e-commerce genéricos no distinguen medicamentos de venta libre de antibióticos o fármacos que requieren prescripción.
4. **Cero trazabilidad operativa:** ausencia de bitácora de movimientos de stock, alertas automáticas de reposición y registro de auditoría ante accesos o cambios críticos.

---

## Qué propone TuFarmacia

TuFarmacia propone un **ecosistema farmacéutico unificado** con una sola fuente de verdad entre el mostrador clínico y el paciente:

- **Experiencia Paciente (B2C):** catálogo clínico con fotografía real de estudio por medicamento, búsqueda por nombre, SKU, lote o principio activo (DCI), ficha técnica completa con trazabilidad FEFO, carrito con validación de stock en vivo, checkout con cálculo fiscal local (**RD$**, **ITBIS 18%**, envío gratis desde `RD$500`), captura de referencia de receta (`Rx`) e historial de pedidos con comprobante PDF.
- **Consola Operativa Farmacéutica (B2B):** estación **POS** de mostrador rápido, tablero analítico ejecutivo, gestión de catálogo y lotes con semáforo FEFO (`Vigente`, `Por vencer`, `Crítico`, `Vencido`), panel de movimientos y reposición de inventario, gestión de órdenes, clientes y alertas en tiempo real.
- **Seguridad por diseño (Defense in Depth):** aislamiento de base de datos con RLS en Supabase, cabeceras HTTP A+ en Vercel, validación de reglas sanitarias y de stock en el servidor, y un **Entorno Demo Controlado** para evaluación pública sin comprometer el sistema.

---

## Accesos Demo Interactivos (Entorno Controlado)

Para facilitar la evaluación técnica y de arquitectura por parte de reclutadores y revisores, el inicio de sesión (`https://tufarmacia-01.vercel.app/login`) incluye **dos accesos demo preconfigurados** que cubren ambas caras de la plataforma:

| Perfil | Correo | Contraseña | Vista principal | Qué puedes explorar |
| :--- | :--- | :--- | :--- | :--- |
| **Demo Cliente (B2C)** | `cliente@demo.com` | `cliente123` | Tienda Paciente (`/`, `/products`) | Catálogo con fotos reales, filtros por categoría y forma farmacéutica, ficha clínica con trazabilidad FEFO, carrito con control de stock, checkout con validación `Rx` e historial de pedidos. |
| **Demo Admin (B2B)** | `admin@tufarmacia.com` | `admin123` | Consola ERP y POS (`/admin`) | Mostrador POS, Dashboard analítico, inventario con alertas de stock y caducidad FEFO, registro de movimientos, gestión de órdenes y panel de clientes. |

### Cómo funciona el Entorno Demo Controlado
Ambas cuentas operan sobre el backend real en producción bajo un middleware de sandbox ([demoGuard.js](apps/api/src/middleware/demoGuard.js)) diseñado para permitir una auditoría completa sin riesgo de vandalismo:

- **Lectura completa de la arquitectura real** (API REST, PostgreSQL, autenticación JWT, POS, gráficos, FEFO y flujos de compra).
- **Protección contra mutaciones destructivas (`403 DEMO_SANDBOX_PROTECTED`):** bloquea eliminar, crear o alterar precios/fichas del catálogo principal, cambiar las contraseñas o perfiles de las cuentas demo, suspender usuarios o alterar pedidos de terceros.
- **Pruebas acotadas de escritura:** permite probar pedidos y ajustes/reposiciones de inventario dentro de límites seguros (evitando agotar el stock a `0` o inundar la base de datos).
- **Enmascaramiento automático de PII:** cuando el observador navega con el Demo Admin, los correos, teléfonos y direcciones de usuarios reales se enmascaran automáticamente en el servidor.

---

## Stack Tecnológico

| Capa | Tecnologías | Detalle de implementación |
| :--- | :--- | :--- |
| **Frontend (`apps/web`)** | React 18, Vite 5, React Router 6, CSS Modules, Chart.js | Sistema de diseño editorial clínico con tokens semánticos, soporte responsive (`360px` a `1440px`), ESLint estricto (`--max-warnings 0`) y adaptador dual (`VITE_API_URL` o respaldo local). |
| **Backend (`apps/api`)** | Node.js, Express 4, `pg`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `express-validator` | API REST modular con transacciones SQL (`withTransaction`), control FEFO en servidor, generación de facturas PDF y auditoría en base de datos. |
| **Base de Datos** | PostgreSQL (Supabase) | 21 tablas relacionales (usuarios, productos, categorías, lotes, proveedores, órdenes, pagos, movimientos de inventario, alertas, `audit_log`, notificaciones), triggers automáticos y vistas de reportes. |
| **Dominio Compartido (`packages/shared`)** | JavaScript ESM (`@tufarmacia/shared`), `node:test` | Contratos compartidos entre frontend y backend: jerarquía de roles clínicos, semáforo FEFO y pruebas unitarias automatizadas. |
| **Infraestructura y Deploy** | Vercel, Render, Supabase, GitHub | Monorepo con workspaces npm, blueprint `render.yaml` para la API y `vercel.json` con cabeceras de seguridad y rewrites SPA. |

---

## Postura de Seguridad Implementada

- **Supabase PostgreSQL:** Row Level Security (`RLS`) activado en las 21 tablas y revocación total (`REVOKE ALL`) para los roles `anon` y `authenticated` sobre el esquema `public`, sellando PostgREST frente a consultas directas con la clave pública.
- **Cabeceras HTTP (Vercel y API):** `Content-Security-Policy` estricta, `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` y `Cross-Origin-Opener-Policy`.
- **Autenticación y Control de Acceso:** contraseñas con `bcrypt` (12 rondas), JWT fijado a `HS256` con validación de `iss`/`aud`, protección contra enumeración por tiempo (*timing attack*), bloqueo temporal por fuerza bruta (`5` intentos / `15 min` en cuentas reales) y registro en `audit_log`.
- **Integridad de API y Anti-Abuso:** CORS estricto por lista blanca, rate limiting escalonado por ruta, límite de payload JSON (`256kb`), validación estricta de UUIDs (`400` antes de SQL), validación de cantidades enteras positivas en pedidos, paginación acotada (`1..100`) y ocultamiento de detalles internos en errores `500`.

---

## Estructura del Monorepo

```text
tufarmacia/
├── apps/
│   ├── web/                 # Frontend React + Vite (Tienda B2C + Consola ERP/POS)
│   └── api/                 # API REST Express + PostgreSQL + PDF + Seguridad
├── packages/
│   └── shared/              # Dominio compartido (@tufarmacia/shared) + tests unitarios
├── render.yaml              # Blueprint de despliegue del API en Render
├── vercel.json              # Configuración de build, SPA rewrites y cabeceras A+ en Vercel
└── package.json             # Orquestación de workspaces y scripts de verificación
```

---

## Desarrollo Local

```bash
# 1. Instalar dependencias de todos los workspaces
npm install

# 2. Levantar API (puerto 4000) y Frontend (puerto 3000) en paralelo
npm run dev

# 3. Ejecutar pruebas unitarias, chequeo de API, ESLint y build de producción
npm run verify
```

### Migración y carga inicial en PostgreSQL
```bash
DATABASE_URL="postgresql://..." DB_SSL=true npm run db:migrate
DATABASE_URL="postgresql://..." DB_SSL=true npm run db:seed
```
