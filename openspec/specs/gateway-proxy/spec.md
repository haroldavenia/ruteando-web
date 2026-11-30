# gateway-proxy Specification

## Purpose
Define cómo el BFF (`next-ruteando`) reenvía al HanoIT Gateway las peticiones del navegador: el navegador solo habla con el BFF, que añade la clave de API y el token de la sesión en el servidor, de modo que ninguno de los dos llega nunca al navegador.

## Requirements

### Requirement: Reenvío de peticiones
El BFF SHALL reenviar toda petición permitida a `/middleware/data/**` hacia `<GATEWAY_URL>/api/v1/**` conservando método, parámetros de consulta, cuerpo, código de estado y cuerpo de la respuesta.

#### Scenario: Consulta con parámetros
- **WHEN** el navegador pide `GET /middleware/data/places?page=0&size=20` con sesión iniciada
- **THEN** el gateway recibe `GET /api/v1/places?page=0&size=20`

#### Scenario: Borrado sin cuerpo
- **WHEN** el gateway responde 204 a un `DELETE`
- **THEN** el navegador recibe 204 sin cuerpo

#### Scenario: Error del gateway
- **WHEN** el gateway responde un error de cliente (4xx) con su cuerpo
- **THEN** el navegador recibe ese mismo estado y cuerpo

### Requirement: Solo lo que la lista permite
El BFF SHALL reenviar únicamente los recursos, métodos y roles declarados en la lista de rutas permitidas (`lib/allowlist.ts`) y SHALL NOT reenviar nunca `auth/**`, que atienden las rutas propias de `auth`, `mfa` y `sso`.

#### Scenario: Recurso fuera de la lista
- **WHEN** el navegador pide un recurso que no está en la lista
- **THEN** la respuesta es 404 sin más pistas y el gateway no recibe nada

#### Scenario: Rol insuficiente
- **WHEN** una persona con un rol que no figura para ese recurso y método lo pide
- **THEN** la respuesta es 404 y el gateway no recibe nada

#### Scenario: Rutas de autenticación
- **WHEN** el navegador pide `/middleware/data/auth/login` o una variante normalizada de esa ruta
- **THEN** la respuesta es 404 y el segundo factor no puede saltarse

### Requirement: La clave de API solo vive en el servidor
El BFF SHALL añadir la cabecera `X-Api-Key` con el valor de `GATEWAY_API_KEY` a cada petición reenviada y SHALL NOT exponer ese valor al navegador.

#### Scenario: Clave enviada por el cliente
- **WHEN** el navegador envía su propia cabecera `X-Api-Key`
- **THEN** el gateway recibe únicamente el valor de `GATEWAY_API_KEY`

#### Scenario: Clave ausente de las respuestas y de los ficheros servidos
- **WHEN** se inspeccionan las cabeceras de respuesta del BFF y los ficheros que sirve al navegador
- **THEN** el valor de `GATEWAY_API_KEY` no aparece en ninguno

### Requirement: Petición de servidor a servidor
El BFF SHALL NOT reenviar al gateway las cabeceras `Origin`, `Cookie`, `Authorization` ni `X-Api-Key` del navegador, para que la llamada se trate como de servidor a servidor.

#### Scenario: Petición con Origin y cookies
- **WHEN** el navegador envía una petición con `Origin` y cookies de sesión
- **THEN** el gateway la recibe sin `Origin` ni `Cookie`, con `X-Api-Key` y con `Authorization: Bearer` puesto por el BFF

### Requirement: Sesión en cookies httpOnly
El BFF SHALL guardar la sesión en las cookies `rt_access`, `rt_refresh` y `rt_user`, todas `httpOnly` y `SameSite=Lax`, y SHALL NOT enviar al navegador los tokens del gateway de ninguna otra forma.

#### Scenario: Inicio de sesión
- **WHEN** el gateway devuelve una sesión tras un inicio de sesión correcto
- **THEN** la respuesta al navegador no contiene `accessToken` ni `refreshToken` y las tres cookies se escriben como `httpOnly`

#### Scenario: Datos del usuario en la cookie
- **WHEN** se escribe `rt_user`
- **THEN** contiene solo lo necesario para pintar la interfaz y comprobar el rol, con firma, sin teléfono ni fechas

#### Scenario: Cierre de sesión
- **WHEN** la persona cierra sesión
- **THEN** las tres cookies se borran

### Requirement: Renovación de la sesión
El BFF SHALL renovar el token de acceso con el de refresco cuando haya caducado o el gateway responda 401, con una única petición de refresco compartida, y SHALL reintentar la petición una sola vez.

#### Scenario: Token de acceso caducado
- **WHEN** falta la cookie `rt_access` y existe `rt_refresh` válida
- **THEN** el BFF pide `POST /auth/refresh`, guarda la sesión nueva y atiende la petición

#### Scenario: 401 del gateway
- **WHEN** el gateway responde 401 a una petición reenviada
- **THEN** el BFF renueva la sesión una vez y repite la petición una sola vez

#### Scenario: Peticiones concurrentes
- **WHEN** varias peticiones necesitan renovar con el mismo token de refresco a la vez
- **THEN** se realiza una sola llamada a `POST /auth/refresh`

#### Scenario: Refresco fallido
- **WHEN** el refresco falla o no hay token de refresco
- **THEN** se borran las cookies de sesión y la respuesta es 401 con el mensaje «Sesión caducada.»

### Requirement: Origen y frecuencia de las peticiones
El BFF SHALL rechazar las peticiones que cambian estado cuyo `Origin` no coincida con el `Host` (o `X-Forwarded-Host`) y SHALL limitar a 600 peticiones por minuto y por IP el proxy de datos.

#### Scenario: Origen distinto
- **WHEN** llega un `POST` con `Origin` de otro sitio, o sin `Origin`
- **THEN** la respuesta es 403 y el gateway no recibe nada

#### Scenario: Exceso de peticiones
- **WHEN** una IP supera las 600 peticiones por minuto
- **THEN** la respuesta es 429

### Requirement: Tamaño máximo del cuerpo
El BFF SHALL rechazar con 413 los cuerpos de más de 10 MB.

#### Scenario: Cuerpo demasiado grande
- **WHEN** el navegador envía un cuerpo de más de 10 MB
- **THEN** la respuesta es 413 y el gateway no recibe nada

### Requirement: Fallos del gateway
El BFF SHALL responder con un error JSON de mensaje genérico cuando el gateway no esté disponible, sin revelar su dirección ni la clave.

#### Scenario: Gateway inaccesible
- **WHEN** el gateway no acepta la conexión
- **THEN** la respuesta es 502 con el mensaje «El servicio no está disponible.»

#### Scenario: Gateway lento
- **WHEN** el gateway no responde dentro de `GATEWAY_TIMEOUT_MS` (30 000 ms por defecto)
- **THEN** la respuesta es 504 con el mismo mensaje genérico

#### Scenario: Error de servidor del gateway
- **WHEN** el gateway responde con un 5xx
- **THEN** la respuesta es 502 con el mensaje genérico y sin el cuerpo original

#### Scenario: Gateway sin configurar
- **WHEN** falta `GATEWAY_URL` o `GATEWAY_API_KEY` (y no se usa el modo simulado)
- **THEN** la respuesta es 503 con el mensaje genérico
