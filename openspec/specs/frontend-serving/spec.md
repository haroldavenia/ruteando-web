# frontend-serving Specification

## Purpose
Define cómo el servidor de Next.js (`proxy.ts` y los Route Handlers) sirve la aplicación: guardia de acceso, cabeceras de seguridad y política de contenido, comprobación de estado, instalación como aplicación (PWA) y variables obligatorias en producción.

## Requirements

### Requirement: Guardia de acceso a las páginas
El servidor SHALL redirigir a `/access` las peticiones de páginas privadas que no lleven una cookie `rt_user` con firma válida y una de las cookies de token, conservando la ruta pedida en `returnUrl`, y SHALL dejar pasar sin sesión solo `/access/**`, `/legal/**`, `/about`, `/offline` y los archivos públicos.

#### Scenario: Página privada sin sesión
- **WHEN** se pide `/journeys?page=2` sin sesión
- **THEN** la respuesta es una redirección a `/access?returnUrl=%2Fjourneys%3Fpage%3D2`

#### Scenario: Página pública
- **WHEN** se pide `/about` o `/legal/privacy` sin sesión
- **THEN** la respuesta es 200

#### Scenario: Cookie manipulada
- **WHEN** se pide una página privada con una cookie `rt_user` con la firma alterada
- **THEN** la respuesta es una redirección a `/access`

### Requirement: Cabeceras de seguridad
El servidor SHALL añadir cabeceras de seguridad a las respuestas de las páginas y de los Route Handlers.

#### Scenario: Cabeceras básicas
- **WHEN** se pide una página
- **THEN** la respuesta lleva `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=()`

#### Scenario: HSTS solo con HTTPS
- **WHEN** la petición llega por HTTPS o con `X-Forwarded-Proto: https`
- **THEN** la respuesta lleva `Strict-Transport-Security`
- **AND** una petición por HTTP sin esa cabecera no la lleva

#### Scenario: Respuestas sin caché
- **WHEN** se piden rutas de `/middleware/**` o de `/gateway/sso/**`
- **THEN** la respuesta lleva `Cache-Control: no-store`

### Requirement: Política de seguridad de contenido
El servidor SHALL enviar una `Content-Security-Policy` con un nonce distinto por petición que solo permita scripts del propio origen, prohíba los objetos incrustados y la incrustación en otros sitios, y admita únicamente los orígenes externos que la aplicación necesita (las teselas de OpenStreetMap).

#### Scenario: Modo por defecto
- **WHEN** `CSP_MODE` no está definida
- **THEN** la política se envía en `Content-Security-Policy-Report-Only` y no en `Content-Security-Policy`

#### Scenario: Modo de bloqueo
- **WHEN** `CSP_MODE=enforce`
- **THEN** la política se envía en `Content-Security-Policy`

#### Scenario: Desactivada
- **WHEN** `CSP_MODE=off`
- **THEN** la respuesta no lleva ninguna de las dos cabeceras de CSP y conserva las demás cabeceras de seguridad

#### Scenario: Contenido de la política
- **WHEN** se lee la política enviada
- **THEN** `script-src` es `'self'` con el nonce de la petición y `'strict-dynamic'`, sin `'unsafe-inline'` ni `'unsafe-eval'`; `object-src` es `'none'`; `frame-ancestors` es `'none'`; `base-uri` y `form-action` son `'self'`; `connect-src` es `'self'`; e `img-src` incluye `https://tile.openstreetmap.org`

#### Scenario: Nonce por petición
- **WHEN** se hacen dos peticiones a la misma página
- **THEN** el nonce de la política es distinto en cada una

#### Scenario: Sin violaciones en la aplicación
- **WHEN** se recorren en un navegador real, con `CSP_MODE=enforce`, el acceso, el inicio, un listado, el mapa de lugares y el editor de zonas
- **THEN** la consola no registra ninguna violación de la política

### Requirement: Comprobación de estado
El servidor SHALL responder `200` con `{"status":"ok"}` a `GET /healthCheck` sin pedir sesión.

#### Scenario: Servidor sano
- **WHEN** se pide `GET /healthCheck`
- **THEN** la respuesta es 200 con `{"status":"ok"}`

### Requirement: Aplicación instalable sin guardar datos privados
La aplicación SHALL ofrecer un manifiesto web y un service worker (`/sw.js`) que guarden solo `/_next/static`, los iconos, `/offline` y las teselas de OpenStreetMap, y SHALL NOT guardar nunca el HTML de las navegaciones ni las respuestas de `/middleware/**` o `/gateway/**`.

#### Scenario: Sin conexión
- **WHEN** no hay conexión y la persona navega a una página
- **THEN** se muestra `/offline`

#### Scenario: Datos privados
- **WHEN** se inspecciona la caché del service worker tras usar la aplicación
- **THEN** no contiene HTML de navegaciones ni respuestas de `/middleware/**`

#### Scenario: Actualización del worker
- **WHEN** se pide `/sw.js`
- **THEN** la respuesta lleva `Cache-Control: no-cache, no-store, must-revalidate`

### Requirement: Secreto de sesión obligatorio en producción
El servidor SHALL NOT arrancar en producción sin `SESSION_SECRET` de 32 caracteres o más.

#### Scenario: Sin secreto
- **WHEN** se arranca en producción sin `SESSION_SECRET`
- **THEN** el proceso termina con un error que nombra la variable

### Requirement: Arranque con el gateway simulado
`pnpm start` SHALL ejecutar `scripts/start.mjs`, que con `GATEWAY_MODE=mock` levanta antes `scripts/mock-gateway.mjs` y avisa si falta `MOCK_GATEWAY_PASSWORD`.

#### Scenario: Modo simulado
- **WHEN** se ejecuta `pnpm start` con `GATEWAY_MODE=mock`
- **THEN** el gateway simulado escucha en `MOCK_GATEWAY_PORT` (4010 por defecto) y el registro avisa «MODO MOCK»
