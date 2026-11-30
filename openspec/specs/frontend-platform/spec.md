# frontend-platform Specification

## Purpose
Define la plataforma sobre la que corre la aplicación: un único paquete Next.js (`next-ruteando`) como frontend y BFF, en un workspace de pnpm, con las versiones de Node admitidas y las comprobaciones de calidad que debe cumplir.

## Requirements

### Requirement: Un solo frontend
El repositorio SHALL contener un único frontend y servidor, `next-ruteando`, y SHALL NOT contener código, dependencias ni configuración del frontend Angular, del servidor Express ni de la línea AngularJS de Hanoit.

#### Scenario: Directorios del repositorio
- **WHEN** se listan los directorios de la raíz de `main`
- **THEN** el código de la aplicación está solo en `next-ruteando/` y no existen `ng-ruteando/`, `server/` ni `master/`

#### Scenario: Dependencias de Angular
- **WHEN** se buscan paquetes `@angular/*` en los `package.json` y en `pnpm-lock.yaml`
- **THEN** no aparece ninguno

### Requirement: Versiones de Node admitidas
El proyecto SHALL declarar en `engines` las versiones de Node admitidas (`^22.22.3 || ^24.15.0 || >=26.0.0`) y SHALL fijar en `.nvmrc` la que usan el desarrollo y la integración continua.

#### Scenario: Versión no admitida
- **WHEN** se instala con una versión de Node fuera de `engines`
- **THEN** pnpm avisa de que la versión no es compatible

### Requirement: Gestor de paquetes único
El repositorio SHALL usar pnpm con un solo `pnpm-lock.yaml` en la raíz, SHALL declarar su versión en `packageManager` y SHALL NOT versionar un `package-lock.json`.

#### Scenario: Instalación reproducible
- **WHEN** se ejecuta `pnpm install --frozen-lockfile` en un clon limpio
- **THEN** instala exactamente lo del lockfile y falla si este no coincide con los `package.json`

### Requirement: Calidad del paquete
`next-ruteando` SHALL pasar su lint (ESLint) y su formato (Prettier) con cero errores y cero avisos, la comprobación de tipos de TypeScript y sus pruebas con una cobertura mínima del 80 % en sentencias, ramas, funciones y líneas.

#### Scenario: Comprobaciones locales
- **WHEN** se ejecutan `lint`, `format`, `typecheck` y `test:coverage` con `pnpm --filter next-ruteando run <script>`
- **THEN** terminan con código 0

#### Scenario: Cobertura insuficiente
- **WHEN** la cobertura de cualquiera de las cuatro métricas baja del 80 %
- **THEN** `test:coverage` termina en fallo

### Requirement: Compilación de producción
`pnpm run build` SHALL compilar la aplicación para producción sin errores, con salida `standalone`, y `next-ruteando/Dockerfile` SHALL construir una imagen que la ejecute con un usuario sin privilegios de administrador.

#### Scenario: Compilación
- **WHEN** se ejecuta `pnpm run build` tras instalar las dependencias
- **THEN** termina con código 0 y genera la salida de producción

#### Scenario: Imagen
- **WHEN** se ejecuta `docker build -f next-ruteando/Dockerfile .` desde la raíz
- **THEN** la imagen se construye y el proceso no corre como `root`
