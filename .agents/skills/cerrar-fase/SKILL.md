---
name: cerrar-fase
description: Comprueba que todas las historias de una fase están Hecha o Descartada, ejecuta la regresión completa y la trazabilidad de la fase, y deja el informe para la firma humana.
---

# Cerrar fase

1. `node tools/specs.mjs trace --fase <fase>`: 0 problemas (las `BCK`/`AJU` abiertas de su fase intermedia se informan sin bloquear; esa fase se cierra aparte con `/cerrar-fase f<N>x-mejoras-backend`).
2. Regresión: `npm test`, `npm run test:unit`, `npm run test:integration`, `npm run test:server`, `npm run test:e2e`.
3. `node tools/specs.mjs legacy-scan`: sin coincidencias de historias `Hecha`.
4. **Mejoras del backend** (HAR-006, `.agents/rules/mejoras-backend.md`): revisa otra vez la sección 12 de cada historia de la fase, sus informes y el contrato. Si hay mejoras: completa `specs/migracion-api-v1/f<N>x-mejoras-backend/` (p. ej. `f1x-mejoras-backend` para `f1-acceso`; ya tiene las `BCK` en Borrador que crearon las historias) con una `BCK-nnn` por mejora nueva (plantilla `specs/_templates/spec-backend.md`) y, si el frontend implementado debe cambiar, su `AJU-nnn` (plantilla de historia, «Depende de: BCK-nnn»); pon las `BCK` en la sección 12 de las historias de origen; `node tools/specs.mjs lint <ID>` en PASS para cada `BCK`/`AJU` y `node tools/specs.mjs dod <ID>` para cada historia; y escribe `entrega-backend.md` en esa carpeta (formato de `BACKEND_PENDIENTES_RESPUESTA.md`) para la persona. Si no hay mejoras, anota «Sin mejoras del backend» en el cierre.
5. Escribe `specs/migracion-api-v1/<fase>/evidencia/cierre-<fase>.md` con resultados literales, dispensas abiertas (sondas sin backend) y riesgos; pide la firma del responsable humano.
