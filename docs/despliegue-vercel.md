# Publicar Divix en la nube (Vercel + TiDB Cloud)

Divix queda en internet como **dos proyectos de Vercel** que salen del mismo repositorio, más una **base MySQL en la nube**:

| Parte | Dónde | Carpeta del repo |
|---|---|---|
| Frontend (React + Vite) | Vercel | `frontend/` |
| Backend (NestJS) | Vercel (como Vercel Function) | `backend/` |
| Base de datos | TiDB Cloud Starter (compatible con MySQL, plan gratuito) | `backend/sql/schema.sql` |

> **La base JSON no sirve en Vercel.** El backend corre como funciones que no guardan archivos, así que hace falta MySQL. Con `NODE_ENV=production`, que Vercel pone solo, el backend se niega a arrancar con `DB_DRIVER=json`.

Antes de empezar, une `develop` a `main`: Vercel publica en producción la rama principal del repo.

---

## 1. Base de datos en TiDB Cloud

1. Crea una cuenta en **tidbcloud.com** y un clúster **Starter** (gratuito). Elige la región más cercana, por ejemplo una de Estados Unidos.
2. En el clúster, entra a **Connect** y anota los datos de conexión: **host**, **puerto** (normalmente `4000`), **usuario** (algo como `xxxx.root`) y **contraseña** (genérala ahí).
3. Abre el **SQL Editor** del clúster, pega todo el contenido de `backend/sql/schema.sql` y ejecútalo. Crea la base `divix` con sus tablas, el usuario `admin` (contraseña `Divix12345`), el Cliente General, USD y EUR.
4. *(Opcional, para la demo)* Para tener las operaciones de 2 años, las estadísticas y el pronóstico:
   ```bash
   # En tu computadora, con el proyecto corriendo al menos una vez con la base JSON:
   cd backend
   TZ=UTC node scripts/json-a-sql.cjs   # genera data/datos-json.sql (Git Bash, Mac o Linux)
   # En PowerShell:  $env:TZ="UTC"; node scripts/json-a-sql.cjs
   ```
   El `TZ=UTC` es importante porque en la nube el backend y la base trabajan en UTC. Sin él, las horas de la demo saldrían corridas 6 horas.
   Después ejecuta `data/datos-json.sql` en la base `divix`, desde el SQL Editor o con un cliente MySQL.

## 2. Backend en Vercel

1. En **vercel.com → Add New → Project**, importa el repo `raulchvzt/Divix`.
2. **Project Name:** `divix-api`, o el que quieran.
3. **Root Directory:** `backend`. Vercel detecta NestJS solo, así que no hay que poner comando de build.
4. En **Environment Variables** agrega:

   | Variable | Valor |
   |---|---|
   | `DB_DRIVER` | `mysql` |
   | `DB_HOST` | host de TiDB |
   | `DB_PORT` | `4000` |
   | `DB_USER` | usuario de TiDB |
   | `DB_PASSWORD` | contraseña de TiDB |
   | `DB_NAME` | `divix` |
   | `DB_SSL` | `true` |
   | `JWT_SECRET` | una clave larga y aleatoria: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `CORS_ORIGIN` | por ahora `http://localhost:5173`; se cambia en el paso 4 |
   | `ZONA_HORARIA` | `America/Mexico_City` (opcional, es el valor por defecto) |
   | `DEEPSEEK_API_KEY` o `ANTHROPIC_API_KEY` | opcional, para Divix AI |
   | `BANXICO_TOKEN` | opcional, para el dólar FIX |

5. **Deploy.** Al terminar, Vercel da una dirección como `https://divix-api.vercel.app`. Para comprobarla, abre `https://divix-api.vercel.app/monedas` en el navegador: debe responder **401** (pide sesión). Eso significa que el backend y la base funcionan.

## 3. Frontend en Vercel

1. Otra vez **Add New → Project** con el mismo repo.
2. **Project Name:** `divix`. **Root Directory:** `frontend`. Vercel detecta Vite.
3. **Environment Variables:** `VITE_API_URL` = la dirección del backend del paso 2, por ejemplo `https://divix-api.vercel.app`, **sin `/` al final**.
4. **Deploy.** Te da algo como `https://divix.vercel.app`.

`frontend/vercel.json` hace que al recargar páginas como `/caja` o `/estadisticas` no salga error 404.

## 4. Conectar los dos

1. En el proyecto del **backend** → **Settings → Environment Variables**, cambia `CORS_ORIGIN` por la dirección del frontend, por ejemplo `https://divix.vercel.app`. Si necesitas varias, sepáralas con coma.
2. **Deployments → ⋯ → Redeploy**, para que tome el cambio.
3. Entra a la dirección del frontend con `admin` / `Divix12345` y **cambia la contraseña** en *Mi perfil*.

## Cómo se actualiza

Cada vez que unan un PR a `main`, Vercel vuelve a publicar los dos proyectos solo. Los PR a otras ramas generan una **vista previa** con su propia dirección.

## Si algo falla

| Síntoma | Causa probable |
|---|---|
| El login dice que no hay conexión, o la consola del navegador muestra un error de CORS | `CORS_ORIGIN` del backend no coincide exactamente con la dirección del frontend. Revisa que no tenga `/` al final y vuelve a desplegar. |
| `/monedas` responde 500 o "This Serverless Function has crashed" | Datos de la base mal escritos o falta `DB_SSL=true`. Revisa **Logs** en el proyecto del backend. |
| Error 404 al recargar una página del frontend | Falta `frontend/vercel.json` o el Root Directory no es `frontend`. |
| La primera petición tarda unos segundos | Es normal: la función "despierta" después de un rato sin uso. |
