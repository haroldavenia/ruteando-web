# frontend-serving Specification

## Purpose
Define cómo el servidor Express del repositorio publica la aplicación Angular compilada de `ng-ruteando`, de modo que las rutas del cliente funcionen al recargar y que las rutas que no son del cliente (`/api/*`, `/auth/*`) no devuelvan la página de la aplicación.

## Requirements

### Requirement: Publicación de la aplicación compilada
El servidor SHALL publicar la salida de navegador compilada de `ng-ruteando` como contenido estático.

#### Scenario: Página principal
- **WHEN** se ejecuta `pnpm start` en la raíz tras compilar el frontend y se pide `GET /`
- **THEN** la respuesta es 200 y contiene el HTML de la aplicación `ng-ruteando`

#### Scenario: Recurso estático
- **WHEN** se pide un fichero compilado existente, como un `.js` o `.css` de la aplicación
- **THEN** la respuesta es 200 con el tipo de contenido correspondiente

### Requirement: Rutas del cliente
El servidor SHALL responder con la página de la aplicación a cualquier ruta de navegación que no corresponda a un fichero ni a una ruta de API.

#### Scenario: Recarga en ruta profunda
- **WHEN** se pide `GET /rutas/listado` con cabecera `Accept: text/html`
- **THEN** la respuesta es 200 con el HTML de la aplicación y el router del cliente resuelve la ruta

#### Scenario: Fichero inexistente
- **WHEN** se pide una ruta con extensión de fichero que no existe, como `/inexistente.js`
- **THEN** la respuesta es 404 y no el HTML de la aplicación

### Requirement: Compilación ausente
El servidor SHALL indicar con claridad que falta la compilación del frontend en lugar de fallar de forma opaca.

#### Scenario: Directorio de compilación inexistente
- **WHEN** se ejecuta `pnpm start` sin haber compilado el frontend y se pide `GET /`
- **THEN** el servidor arranca, escribe en el log el comando necesario para compilar y responde 503 con un mensaje que lo indica

### Requirement: Un solo frontend publicado
El repositorio SHALL contener un único proyecto Angular publicable.

#### Scenario: Proyecto anterior eliminado
- **WHEN** se inspecciona el repositorio
- **THEN** no existe el directorio `ruteando-ng/` y ningún fichero versionado de código o configuración lo referencia como destino de compilación

### Requirement: Rutas de API y autenticación desconocidas
El servidor SHALL responder 404 en JSON a cualquier petición bajo `/api/*` o `/auth/*` y nunca con la página de la aplicación, porque esas rutas no son del cliente.

#### Scenario: GET a una ruta de API
- **WHEN** se pide `GET /api/me` con cabecera `Accept: text/html`
- **THEN** la respuesta es 404 con un cuerpo JSON de mensaje y no el HTML de la aplicación

#### Scenario: POST de autenticación
- **WHEN** se envía `POST /auth/login`
- **THEN** la respuesta es 404 con un cuerpo JSON de mensaje, sin esperar a ninguna base de datos

#### Scenario: Sin base de datos
- **WHEN** se ejecuta `pnpm start` sin MongoDB ni `MONGO_URI`
- **THEN** el servidor arranca sin errores de conexión en el registro

### Requirement: Repositorio sin la aplicación anterior
El repositorio SHALL contener un único frontend, `ng-ruteando`, y ningún código, dependencia ni configuración de la aplicación AngularJS ni del backend de ejemplo de Satellizer.

#### Scenario: Directorios retirados
- **WHEN** se inspecciona la raíz del repositorio
- **THEN** no existen `master/`, `externModules/`, `json/`, `build/` ni un `index.html` en la raíz

#### Scenario: Sin credenciales incrustadas
- **WHEN** se buscan claves de API o secretos en los ficheros versionados
- **THEN** no hay ninguna clave de Google Maps ni valores por defecto de secretos OAuth, y el servidor solo lee `GATEWAY_URL`, `GATEWAY_API_KEY`, `GATEWAY_TIMEOUT_MS`, `PORT` y `WEB_DIST`

#### Scenario: Dependencias del servidor
- **WHEN** se lee el `package.json` de la raíz
- **THEN** no declara `mongoose`, `jwt-simple`, `bcryptjs`, `request`, `multer`, `faker`, `karma` ni `protractor`

### Requirement: Cabeceras de seguridad
El servidor SHALL añadir cabeceras de seguridad a todas sus respuestas, incluidas las del proxy del gateway y las del contenido estático.

#### Scenario: Cabeceras básicas
- **WHEN** se pide cualquier ruta del servidor
- **THEN** la respuesta lleva `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin` y una `Permissions-Policy` que no concede cámara, micrófono ni geolocalización, y no lleva `X-Powered-By`

#### Scenario: HSTS solo con HTTPS
- **WHEN** la petición llega con `X-Forwarded-Proto: https`
- **THEN** la respuesta lleva `Strict-Transport-Security`
- **AND** una petición sin esa cabecera sobre HTTP no la lleva

### Requirement: Política de seguridad de contenido
El servidor SHALL enviar una `Content-Security-Policy` que solo permita ejecutar scripts del propio origen, prohíba los objetos incrustados y la incrustación en otros sitios, y admita únicamente los orígenes externos que la aplicación necesita.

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
- **THEN** `script-src` es `'self'` sin `'unsafe-inline'` ni `'unsafe-eval'`, `object-src` es `'none'`, `frame-ancestors` es `'none'`, `base-uri` y `form-action` son `'self'`, y `img-src` incluye `https://tile.openstreetmap.org`

#### Scenario: Orígenes de imagen adicionales
- **WHEN** `CSP_IMG_SRC` contiene `https://tiles.example.invalid`
- **THEN** `img-src` incluye ese origen además de los de serie

#### Scenario: Sin violaciones en la aplicación
- **WHEN** se recorren en un navegador real, servidos por este servidor, el acceso, el inicio, un listado, el mapa de lugares y el editor de zonas
- **THEN** la consola no registra ninguna violación de la política
