# Panel de Administración — Landing CMS

SPA de administración del portafolio de **Ian Oscani**, construida con
**Vite + React 18 + TypeScript** y conectada exclusivamente a **`POST /graphql`**
mediante la cookie de sesión `cms_session` (`HttpOnly`, `SameSite=Lax`).

Reemplaza por completo a SQLAdmin y se sirve desde el mismo origen que FastAPI en
**`/admin`**, usando el build que este repo publica en
[`LandingPageV2-API/admin-dist`](https://github.com/HVT-IAN/LandingPageV2-API).

---

## 1. Separación de repositorios

| Repo | Responsabilidad |
|---|---|
| `LandingPageV2-CMS` | Código fuente, tipos GraphQL y build del panel. |
| `LandingPageV2-API` | API, base de datos y `admin-dist/` (build servido en `/admin`). |
| `LandingPageV2` | Landing estática en GitHub Pages. |

El panel no necesita su propio hosting: el deploy consiste en copiar `dist/` al
`admin-dist/` de la API y hacer push. Render reconstruye la API y publica el panel.

```text
npm run build  →  dist/  →  npm run publish:api  →  LandingPageV2-API/admin-dist/
```

---

## 2. Estructura

```text
.
├── codegen.ts                # GraphQL Code Generator contra ./schema.graphql
├── schema.graphql            # SDL copiado de la API
├── vite.config.ts            # base: "/admin/", outDir: "dist", proxy /graphql y /uploads
├── scripts/
│   └── publish.mjs           # Copia dist/ a <API>/admin-dist
├── index.html
└── src/
    ├── api/
    │   ├── client.ts         # POST /graphql + uploadImage multipart con XMLHttpRequest
    │   └── operations.ts     # Queries y mutations
    ├── components/
    │   ├── ConfirmDialog.tsx # Modal accesible de confirmación
    │   ├── ImageUploader.tsx # Subida validada (JPG/PNG/WebP <= 5 MB, progreso)
    │   └── RichTextEditor.tsx# TinyMCE 6 self-hosted
    ├── generated/
    │   └── graphql.ts        # Tipos generados (versionado)
    ├── views/
    │   ├── LoginView.tsx
    │   ├── ProjectsView.tsx
    │   ├── AboutView.tsx
    │   ├── SettingsView.tsx
    │   ├── SkillsView.tsx
    │   ├── SocialLinksView.tsx
    │   └── MessagesView.tsx
    ├── App.tsx               # Layout, deep links y badge de no leídos
    ├── main.tsx
    └── styles.css
```

---

## 3. Instalar dependencias

Requisitos: **Node.js 20+** y **npm 9+**.

```powershell
npm install
```

### Generar tipos desde el SDL

Cada vez que cambie `schema.graphql` o las operaciones de `src/api/operations.ts`:

```powershell
npm run codegen
```

Esto actualiza `src/generated/graphql.ts`. El SDL se copia del repo de la API:

```powershell
Copy-Item ..\LandingPageV2-API\docs\graphql\schema.graphql .\schema.graphql
npm run codegen
```

---

## 4. Desarrollar en local

1. Levanta la API en el puerto `8000`:

   ```powershell
   # En LandingPageV2-API
   .venv\Scripts\Activate.ps1
   python -m app.seed
   uvicorn app.main:app --reload --port 8000
   ```

2. En otra terminal, inicia Vite:

   ```powershell
   npm run dev
   ```

3. Abre <http://localhost:5173/admin/>.

   El proxy de Vite redirige `/graphql` y `/uploads` hacia
   `http://127.0.0.1:8000`, manteniendo la cookie `cms_session` en el mismo origen
   sin modificar `ALLOWED_ORIGINS` ni relajar CORS.

---

## 5. Compilar para producción

```powershell
npm run codegen
npm run build
```

- `build` ejecuta `tsc --noEmit && vite build`.
- La salida se escribe en `dist/` con `base: "/admin/"`.
- `emptyOutDir: true` limpia el build anterior.

---

## 6. Publicar en la API

### Con el script

```powershell
npm run build
npm run publish:api -- ..\LandingPageV2-API
```

El script valida que el destino sea el repo de la API, borra `admin-dist/` y copia
`dist/` completo. Después:

```powershell
cd ..\LandingPageV2-API
git add admin-dist
git commit -m "Actualiza el build del panel"
git push
```

### Manual

```powershell
Remove-Item ..\LandingPageV2-API\admin-dist -Recurse -Force
Copy-Item .\dist ..\LandingPageV2-API\admin-dist -Recurse
```

### Qué hace la API con el build

FastAPI monta `admin-dist/` en `/admin` **antes** de `/uploads` y del `StaticFiles`
de `/`:

- Los archivos existentes (`/admin/assets/...`) se sirven directamente.
- Cualquier deep link (`/admin`, `/admin/projects/3`, `/admin/messages`) responde
  `admin-dist/index.html` (SPA fallback), sin 404 al recargar.

---

## 7. Despliegue

1. Compila y publica el build en la API (`npm run build` + `npm run publish:api`).
2. Haz commit y push en `LandingPageV2-API`.
3. Render reconstruye la API desde su repo y sirve el nuevo panel.
4. En producción (`ENVIRONMENT=production`, `COOKIE_SECURE=true`) el panel y
   `/graphql` comparten dominio, así que la cookie funciona sin CORS.

Detalle de Render + Neon:
[`LandingPageV2-API/docs/DEPLOY.md`](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/DEPLOY.md).

---

## 8. Decisiones de diseño y contrato (D4–D8, D10)

- **D4 (Framework):** Vite + React 18 + TypeScript sin frameworks CSS pesados; hoja de
  estilos propia (`src/styles.css`) inspirada en la estética editorial/técnica de la landing.
- **D5 (Editor enriquecido):** TinyMCE 6 (`tinymce@6.8.5` npm self-hosted) con la misma
  barra, bloques (`p`, `h2`, `h3`, `h4`), tipografías y estilos que sanitiza `nh3` en el backend.
- **D6 (Paginación y badge):** usa `MessagePage { items, total, page, pageSize }` y consulta
  `messages(unreadOnly: true, page: 1, pageSize: 1).total` para el contador de no leídos.
- **D7 (Ruta final):** servido en `/admin` con SPA fallback hacia `admin-dist/index.html`.
- **D8 (Codegen):** `@graphql-codegen/cli` + `typescript` + `typescript-operations` contra
  `./schema.graphql` mediante `npm run codegen`.
- **D10 (Retiro de SQLAdmin):** el panel de SQLAdmin se retiró; el acceso pasa por `/admin`.

---

## 9. Reglas del contrato que el panel respeta

- `updateSettings` es **parcial**: solo se envían los campos modificados.
- `updateAbout` es **reemplazo total**: hay que reenviar `paragraphs`.
- `reorderProjects` exige **todos** los IDs existentes.
- `messages.pageSize` se limita a `1..100` y devuelve `total`.
- El HTML lo sanitiza el backend; el panel no debe confiar en HTML externo.

Contrato completo:
[`LandingPageV2-API/docs/graphql/README.md`](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/graphql/README.md).

---

## 10. Problemas frecuentes

| Síntoma | Causa / solución |
|---|---|
| `401` en todas las queries | La API no está corriendo o la cookie no se guardó. Revisa el proxy y `credentials: "include"`. |
| `Cannot find module 'src/generated/graphql'` | Ejecuta `npm run codegen`. |
| Error de tipos tras cambiar la API | Copia el `schema.graphql` nuevo y vuelve a generar. |
| 404 al recargar `/admin/...` en local | Usa `http://localhost:5173/admin/`; el fallback SPA lo aplica FastAPI en producción. |
| El panel desplegado no cambia | Falta copiar el build a `LandingPageV2-API/admin-dist` y hacer push. |
| Imágenes no persisten | El disco de Render es efímero; usa URLs externas o Cloudinary/S3. |
