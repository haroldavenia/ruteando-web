# continuous-integration Specification

## Purpose
Garantiza que cada cambio se verifica automáticamente antes de llegar a la rama principal: se ejecutan las pruebas, la compilación, la validación de las specs y la auditoría de dependencias en un entorno reproducible y con permisos mínimos.

## Requirements

### Requirement: Verificación automática de cada cambio
El repositorio SHALL ejecutar la verificación automática en cada pull request, sea cual sea su rama base, y en cada push a `main`.

#### Scenario: Pull request a la rama principal
- **WHEN** se abre o se actualiza un pull request hacia `main`
- **THEN** se ejecuta la verificación y su resultado aparece en el propio pull request

#### Scenario: Pull request apilado
- **WHEN** se abre o se actualiza un pull request cuya base es otra rama de trabajo
- **THEN** se ejecuta igualmente la verificación

#### Scenario: Push a la rama principal
- **WHEN** se fusiona un pull request y `main` recibe los cambios
- **THEN** se ejecuta de nuevo la verificación sobre `main`

#### Scenario: Sin ejecuciones duplicadas ni obsoletas
- **WHEN** se suben varios commits seguidos al mismo pull request
- **THEN** solo termina la ejecución del último y las anteriores se cancelan, y un push a una rama de trabajo con pull request abierto no lanza una segunda ejecución

### Requirement: Comprobaciones que se ejecutan
La verificación SHALL ejecutar, sobre `next-ruteando`, el lint (ESLint), la comprobación de formato (Prettier), la de tipos (TypeScript), las pruebas con cobertura mínima del 80 %, la compilación de producción y la construcción de la imagen, además de la validación estricta de las specs y la auditoría de dependencias de producción, y SHALL fallar si cualquiera de ellas falla.

#### Scenario: Lint o formato incumplidos
- **WHEN** `pnpm --filter next-ruteando run lint` encuentra un error o un aviso, o `format` encuentra un fichero sin formatear
- **THEN** la verificación termina en fallo

#### Scenario: Prueba que falla o cobertura insuficiente
- **WHEN** una prueba falla o la cobertura de sentencias, ramas, funciones o líneas baja del 80 %
- **THEN** la verificación termina en fallo y el pull request no puede fusionarse

#### Scenario: Compilación rota
- **WHEN** la compilación de producción falla o emite un error
- **THEN** la verificación termina en fallo

#### Scenario: Tipos o imagen rotos
- **WHEN** la comprobación de tipos falla o la imagen de producción (`next-ruteando/Dockerfile`) no se construye
- **THEN** la verificación termina en fallo

#### Scenario: Spec inválida
- **WHEN** `openspec validate --specs --strict` encuentra una spec inválida
- **THEN** la verificación termina en fallo

#### Scenario: Vulnerabilidad alta o crítica
- **WHEN** las dependencias de producción del workspace tienen una vulnerabilidad alta o crítica
- **THEN** la verificación termina en fallo, y las vulnerabilidades de dependencias de desarrollo no la hacen fallar

#### Scenario: Una sola comprobación obligatoria
- **WHEN** se mira el resultado de la verificación en el pull request
- **THEN** hay una comprobación resumen llamada `ci` que solo está en verde si todas las demás lo están y que falla si alguna fue cancelada

### Requirement: Entorno reproducible
La verificación SHALL usar la versión de Node del repositorio, instalar las dependencias exactas del `pnpm-lock.yaml` y no necesitar secretos ni acceso al gateway real.

#### Scenario: Versión de Node
- **WHEN** se ejecuta la verificación
- **THEN** usa la versión de Node de `.nvmrc` y la versión de pnpm del campo `packageManager`

#### Scenario: Dependencias exactas
- **WHEN** se instalan las dependencias del workspace (un solo `pnpm-lock.yaml`)
- **THEN** se hace con `pnpm install --frozen-lockfile` y falla si `pnpm-lock.yaml` no coincide con los `package.json`

#### Scenario: Sin secretos
- **WHEN** se inspeccionan el flujo de trabajo y los pasos que ejecuta
- **THEN** no usan ningún secreto del repositorio ni piden nada al gateway real, de modo que también funciona en pull requests de ramas externas

#### Scenario: Clon limpio
- **WHEN** se ejecutan los mismos comandos sobre un clon recién hecho del repositorio
- **THEN** pasan sin depender de ficheros que no estén versionados

### Requirement: Permisos mínimos y acciones fijadas
El flujo de trabajo SHALL tener permisos de solo lectura sobre el contenido, SHALL fijar cada acción de terceros por su SHA y SHALL limitar la duración de cada trabajo.

#### Scenario: Permisos
- **WHEN** se inspecciona el flujo de trabajo
- **THEN** declara `permissions: contents: read` y ningún trabajo pide más permisos

#### Scenario: Acciones fijadas
- **WHEN** se inspeccionan las acciones usadas
- **THEN** cada una está fijada por un SHA completo con su versión en un comentario, no por una etiqueta móvil

#### Scenario: Tiempo máximo
- **WHEN** un trabajo se queda colgado
- **THEN** se corta por su tiempo máximo y la verificación falla

### Requirement: Dependencias vigiladas
El repositorio SHALL revisar cada semana las actualizaciones de las dependencias del workspace (pnpm) y de las acciones del flujo de trabajo.

#### Scenario: Actualizaciones semanales
- **WHEN** hay una versión nueva de una dependencia o de una acción
- **THEN** se abre un pull request de actualización, agrupado por tipo cuando proceda y con un máximo de pull requests abiertos, que pasa por la misma verificación

#### Scenario: Dependencias sin uso
- **WHEN** se inspeccionan las dependencias de producción del workspace
- **THEN** ninguna está declarada sin que algún fichero del proyecto la use

### Requirement: Rama principal protegida
La rama `main` SHALL aceptar cambios solo mediante pull request con la comprobación `ci` en verde.

#### Scenario: Cambio sin verificar
- **WHEN** alguien intenta fusionar un pull request cuya comprobación `ci` ha fallado o no se ha ejecutado
- **THEN** GitHub impide la fusión

#### Scenario: Push directo
- **WHEN** alguien intenta subir commits directamente a `main`
- **THEN** GitHub lo rechaza
