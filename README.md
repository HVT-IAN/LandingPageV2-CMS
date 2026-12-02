# LandingPageV2 — CMS

Panel de administración del portafolio de **Ian Oscani**. SPA construida con
**Vite + React 18 + TypeScript** que consume **`POST /graphql`** mediante la cookie
de sesión `cms_session` (`HttpOnly`, `SameSite=Lax`).

| Repositorio | Contenido |
|---|---|
| **LandingPageV2-CMS** (este) | Código fuente del panel |
| [LandingPageV2-API](https://github.com/HVT-IAN/LandingPageV2-API) | API FastAPI (REST + GraphQL), base de datos y build del panel |
| [LandingPageV2](https://github.com/HVT-IAN/LandingPageV2) | Landing estática publicada en GitHub Pages |

## Cómo encaja

```text
LandingPageV2-CMS  ──build──►  LandingPageV2-API/admin-dist  ──Render──►  /admin
        │                              │
        └──── GraphQL (cookie) ────────┘
```

- El panel **no se despliega por separado**: se compila aquí y el build vive en el
  repo de la API, que lo sirve en `/admin` desde el mismo origen.
- Eso mantiene la cookie `cms_session` sin CORS ni `SameSite=None`.
- `base: "/admin/"` en Vite permite deep links como `/admin/projects/3`.

## Requisitos

- Node.js 20+ y npm 9+
- La API en `http://127.0.0.1:8000` para desarrollo

## Arranque rápido

1. Clona los dos repositorios como hermanos:

   ```text
   LandingPageV2-API/
   LandingPageV2-CMS/
   ```

2. Instala dependencias:

   ```powershell
   npm install
   ```

3. Arranca la API (ver su README) y luego el panel:

   ```powershell
   npm run dev
   ```

4. Abre <http://localhost:5173/admin/>. Vite hace proxy de `/graphql` y `/uploads`
   hacia `http://127.0.0.1:8000`, así que la cookie funciona en el mismo origen.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en `http://localhost:5173/admin/`. |
| `npm run codegen` | Genera `src/generated/graphql.ts` desde `schema.graphql`. |
| `npm run build` | Typecheck (`tsc --noEmit`) y build en `dist/`. |
| `npm run preview` | Sirve `dist/` localmente. |
| `npm run publish:api -- <ruta>` | Copia `dist/` a `admin-dist/` del repo de la API (por defecto `../LandingPageV2-API`). |

## Tipos GraphQL

El SDL está versionado en [`schema.graphql`](schema.graphql), copiado del repo de la API
([`docs/graphql/schema.graphql`](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/graphql/schema.graphql)).

Cuando cambie el esquema:

```powershell
# Copia el SDL actualizado desde LandingPageV2-API/docs/graphql/schema.graphql
npm run codegen
```

`src/generated/graphql.ts` se versiona para que el build no dependa de código generado
en tiempo de CI.

## Compilar y publicar

```powershell
npm run build
npm run publish:api -- ..\LandingPageV2-API

# En LandingPageV2-API
git add admin-dist
git commit -m "Actualiza el build del panel"
git push
```

Render reconstruye la API y sirve el nuevo panel en `/admin`. El flujo completo está en
[`docs/README.md`](docs/README.md).

## Estructura

```text
src/
  api/
    client.ts            Cliente POST /graphql + uploadImage multipart con progreso
    operations.ts        Queries y mutations
  components/
    ConfirmDialog.tsx    Modal de confirmación antes de borrar
    ImageUploader.tsx    Subida validada (JPG/PNG/WebP <= 5 MB)
    RichTextEditor.tsx   TinyMCE 6 self-hosted
  generated/
    graphql.ts           Tipos generados con npm run codegen (versionado)
  views/
    LoginView.tsx        Login (mutation login)
    ProjectsView.tsx     CRUD, drag & drop y reorderProjects
    AboutView.tsx        Sobre mí (reemplazo total)
    SettingsView.tsx     Configuración global (updateSettings parcial)
    SkillsView.tsx       Grupos de tecnologías (reemplazo total)
    SocialLinksView.tsx  Redes sociales (reemplazo total)
    MessagesView.tsx     Bandeja paginada, marcar leído y eliminar
  App.tsx                Layout, deep links y badge de no leídos
  main.tsx
  styles.css
schema.graphql          SDL de la API
codegen.ts              Configuración de GraphQL Code Generator
vite.config.ts          base /admin/, salida dist/, proxy de desarrollo
scripts/publish.mjs     Copia el build a LandingPageV2-API/admin-dist
```

## Documentación

- [`docs/README.md`](docs/README.md) — instalación, desarrollo, publicación y despliegue.
- [API GraphQL](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/graphql/README.md)
  — contrato, errores y ejemplos.
- [API REST](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/REST.md).

## Seguridad

- La sesión es una cookie `HttpOnly`; no hay tokens en `localStorage`.
- El backend sanitiza el HTML con `nh3`; el panel no debe confiar en HTML externo.
- El texto enriquecido se pinta con el resultado sanitizado de la API.
