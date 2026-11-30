# api-client-core Specification

## Purpose
Define la capa común con la que el frontend consume el gateway a través del BFF: URL base, sesión sin tokens en el navegador, errores con mensajes genéricos personalizables, respuestas sin cuerpo, paginación y datos de prueba saneados.

## Requirements

### Requirement: URL base única
Toda petición del navegador al gateway SHALL dirigirse al proxy de datos del BFF, `/middleware/data/<recurso>`, en el origen de la aplicación, y el código del navegador SHALL NOT contener el dominio del gateway.

#### Scenario: Petición a un recurso
- **WHEN** un servicio de datos pide la lista de lugares
- **THEN** la petición sale hacia `/middleware/data/places` en el origen de la aplicación

#### Scenario: Sin dominio del gateway en el código
- **WHEN** se busca el dominio del gateway en `next-ruteando/`
- **THEN** solo aparece, si acaso, en documentación o en ficheros de prueba

### Requirement: Sin tokens en el navegador
El navegador SHALL NOT leer, guardar ni enviar tokens del gateway: la sesión viaja en cookies `httpOnly` y es el BFF quien añade `Authorization` y `X-Api-Key` al reenviar.

#### Scenario: Petición autenticada
- **WHEN** la aplicación pide `GET /middleware/data/journeys` con sesión iniciada
- **THEN** la petición del navegador no lleva `Authorization` y el BFF añade el token al llamar al gateway

#### Scenario: Almacenamiento del navegador
- **WHEN** se inspeccionan `localStorage` y `sessionStorage` tras iniciar sesión
- **THEN** no contienen tokens del gateway

### Requirement: Sesión caducada
Ante un 401 del BFF, el cliente SHALL tratar la sesión como caducada y mostrar el mensaje «Tu sesión no es válida o ha caducado», sin reintentar por su cuenta: la renovación la hace el BFF (ver `gateway-proxy`).

#### Scenario: 401 del BFF
- **WHEN** una petición a `/middleware/data/**` responde 401
- **THEN** el cliente lanza un `ApiError` con estado 401 y ese mensaje, y no repite la petición

### Requirement: Errores con mensaje genérico en español
La aplicación SHALL convertir los fallos HTTP en un error con estado, código, detalles y un mensaje legible en español, y SHALL usar mensajes genéricos por estado cuando no haya uno personalizado.

#### Scenario: Mensajes por defecto
- **WHEN** una petición falla con 400, 401, 403, 404, 429, un 5xx o sin conexión (estado 0)
- **THEN** el mensaje es, respectivamente: "No se pudo completar la solicitud", "Tu sesión no es válida o ha caducado", "No tienes permiso para realizar esta acción", "No se encontró el recurso solicitado", "Demasiados intentos. Espera unos minutos e inténtalo de nuevo", "El servicio no está disponible, inténtalo más tarde" y "No hay conexión con el servidor"

#### Scenario: Cuerpo del servidor conservado, no mostrado
- **WHEN** el gateway responde un error con un cuerpo que incluye un texto de mensaje
- **THEN** ese cuerpo queda disponible en los detalles del error, pero el mensaje que se muestra a la persona sigue siendo el genérico (los servicios propios del BFF, MFA y SSO, aportan un `code` y un mensaje ya redactado en español, que sí se muestra)

#### Scenario: Cuerpo no interpretable
- **WHEN** la respuesta de error tiene un cuerpo vacío, no JSON o con una forma desconocida
- **THEN** se genera igualmente un error con el mensaje genérico del estado y sin lanzar excepciones

#### Scenario: Sin diálogos del navegador
- **WHEN** ocurre cualquier error de red o de servidor
- **THEN** la aplicación no abre `alert` ni otros diálogos modales del navegador

### Requirement: Mensajes de error personalizables
La aplicación SHALL permitir sustituir el mensaje genérico, sin modificar la capa común, por petición, por código de error del backend o por estado.

#### Scenario: Mensaje por petición
- **WHEN** una petición declara un mensaje propio para el estado 404
- **THEN** el error de esa petición usa ese mensaje y las demás peticiones siguen usando el genérico

#### Scenario: Mensaje por código del backend
- **WHEN** se registra un mensaje para el código `PACKAGE_NOT_FOUND` y el gateway responde un error con ese código
- **THEN** el error usa el mensaje registrado

#### Scenario: Prioridad
- **WHEN** coinciden un mensaje por petición, uno por código y el genérico
- **THEN** se usa el de la petición, después el del código y por último el genérico

### Requirement: Respuestas sin cuerpo
La aplicación SHALL tratar como éxito las respuestas 202 y 204, con o sin cuerpo.

#### Scenario: Lista vacía con 202
- **WHEN** `GET /middleware/data/positions` responde 202 con `[]`
- **THEN** el servicio entrega una lista vacía

#### Scenario: Borrado
- **WHEN** `DELETE /middleware/data/places/{id}` responde 204 sin cuerpo
- **THEN** la operación se completa sin error

### Requirement: Paginación tipada
La aplicación SHALL representar las listas paginadas del gateway como páginas con índice de página desde 0.

#### Scenario: Página de resultados
- **WHEN** el gateway responde `{content, page, size, totalElements, totalPages}`
- **THEN** el servicio entrega esa estructura tipada con `content` como lista de entidades

#### Scenario: Parámetros de página
- **WHEN** se pide la segunda página de 20 elementos
- **THEN** la petición lleva `page=1&size=20`

#### Scenario: Listas sin paginar
- **WHEN** el gateway responde directamente un arreglo (por ejemplo `GET /master-domains`)
- **THEN** el servicio entrega un arreglo tipado

### Requirement: Datos de prueba saneados
Los datos de ejemplo del gateway usados en las pruebas SHALL NOT contener tokens, claves de API ni credenciales reales.

#### Scenario: Búsqueda de secretos en los datos de prueba
- **WHEN** se buscan en `next-ruteando/test/fixtures/gateway` las cadenas `accessToken` con valor no vacío, `refreshToken` con valor no vacío, `X-Api-Key`, `gateway_api_key` y la contraseña de la cuenta de pruebas
- **THEN** no aparece ningún valor real

#### Scenario: Contrato verificado
- **WHEN** se ejecutan las pruebas de los servicios de datos
- **THEN** cada servicio comprueba método, URL, cuerpo y la forma de la respuesta contra su dato de ejemplo
