# Tribuna

## Búsqueda mundial de clubes

El buscador usa `worker/src.mjs` para consultar API.SH al elegir clubes de cualquier liga. Al comparar, recupera la última liga compartida disponible y el historial de enfrentamientos de tres temporadas. Si no comparten liga, muestra la clasificación del club local y avisa de ello. La cobertura depende de los datos del proveedor.

Para activar el servicio en Cloudflare Workers Free, añade los secretos de repositorio `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` en GitHub Actions. El flujo usa el secreto existente `APISH_KEY`, despliega el Worker y conecta la página automáticamente. La documentación oficial de Cloudflare explica cómo crear el token limitado a Workers y localizar el ID de cuenta. Requiere una cuenta de Cloudflare. Sin esos secretos solo se pueden comparar clubes de la clasificación publicada.

- [Despliegue de Workers desde GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
- [Límites del plan gratuito](https://developers.cloudflare.com/workers/platform/pricing/)

Las búsquedas y comparaciones consumen créditos de API.SH. Las respuestas se almacenan temporalmente en caché para reducir las consultas repetidas.

Comparador de fútbol en español con siete tablas, selección de dos clubes, escudos y diseño adaptable. La agenda reúne los partidos de fútbol disponibles en el proveedor por fecha y competición. Las comparaciones detalladas corresponden a la liga configurada. La página inicial contiene resultados sintéticos de demostración si aún no hay datos publicados.

## Vista local

Abre `site/index.html` en el navegador. Los archivos de demostración funcionan sin conexión. Para probar una instantánea real, sirve `site` con cualquier servidor HTTP local. El navegador necesita HTTP para cargar `snapshot.json`.

## Hosting y dirección gratuitos

El proyecto está preparado para GitHub Pages en un repositorio público de GitHub Free. La dirección será `https://USUARIO.github.io/REPOSITORIO/`. El subdominio se incluye con el alojamiento. Un dominio propio registrado por separado puede tener coste.

1. Crea un repositorio público y sube **el contenido** de esta carpeta, incluida la carpeta oculta `.github`, a la rama `main`.
2. En Settings → Pages → Build and deployment, selecciona **GitHub Actions**.
3. En Settings → Secrets and variables → Actions, crea el secreto `APISH_KEY` con tu clave de API.SH. No la escribas en los archivos públicos.
4. Por defecto se detecta LaLiga automáticamente a partir de los resultados del Real Madrid. Las variables `TOURNAMENT_ID`, `STAGE_ID`, `LEAGUE_NAME`, `SEASON_LABEL` y `SEASON_START` son opcionales para configurar otra liga. También puedes cambiar `REFERENCE_TEAM_ID` por el ID de un club de esa liga.
5. En Actions → Publicar Tribuna, ejecuta **Run workflow**. La dirección publicada aparece en el entorno `github-pages` al terminar.

Si aún no hay clave, el flujo publica la demostración. Si existe una clave y la consulta falla, la publicación se detiene y conserva el sitio anterior. La agenda se actualiza diariamente a las 08:17 y 20:17 UTC. La clasificación detallada se actualiza los martes y viernes a las 08:17 UTC y al subir cambios a `main` o ejecutar el flujo manualmente. GitHub puede retrasar o desactivar tareas programadas.

## Configuración avanzada de identificadores

API.SH es un proveedor externo de datos de Flashscore. Flashscore no ofrece una API pública oficial según el proveedor. Consulta la documentación y condiciones de uso antes de publicar datos. En el endpoint `search` busca un club o torneo, y en `match` consulta un partido reciente de liga. En su objeto `tournament`, copia `tournament_id` y `stage_id`. Usa la fase principal de liga. La documentación describe los parámetros y la clave.

- [API.SH para Flashscore](https://api.sh/flashscore-api)
- [Clasificaciones](https://api.sh/docs/flashscore-standings)
- [Resultados por club](https://api.sh/docs/flashscore-team-results)
- [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

La detección automática presupone una temporada europea que comienza en julio. Para una liga de año natural o para fijar una fase concreta, configura los identificadores, la etiqueta y la fecha de inicio en formato `AAAA-MM-DD`.

## Datos y cálculo

`node scripts/update.mjs` genera `site/snapshot.json` cuando las cinco variables anteriores y `APISH_KEY` están presentes en el entorno. El script consulta la clasificación general, local y visitante. Descarga resultados de los clubes de la liga y conserva los de las últimas tres temporadas desde el mes de inicio configurado. El historial entre clubes incluye otras competiciones. La forma se calcula con partidos de la liga actual y muestra los últimos 5 generales o 4 según localía. Los empates de puntos en las tablas de forma se ordenan por cantidad de partidos disponibles y después por nombre. Las clasificaciones de temporada conservan las posiciones de la fuente.

El proveedor anuncia 1.000 créditos gratuitos al mes al consultar su página. Cada petición cuesta un crédito. El número real depende de la cantidad de clubes y páginas de resultados. El calendario de dos actualizaciones semanales busca reducir el consumo, aunque el límite gratuito no está garantizado. Las ejecuciones manuales también consumen créditos. Revisa las condiciones y los límites vigentes del proveedor. Los resultados se actualizan al publicar y no son marcadores en directo.

La descarga se limita a ocho páginas por club. Si no alcanza el periodo solicitado, el script falla para evitar publicar un historial incompleto. Algunos clubes recién ascendidos pueden tener resultados de otras divisiones en el historial. La disponibilidad depende de los datos del proveedor.
