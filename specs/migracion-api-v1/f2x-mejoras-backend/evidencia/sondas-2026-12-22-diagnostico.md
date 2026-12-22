# Diagnóstico de las sondas f2x antes de entregar las BCK

Dic 22, 2026 · `F2X_SONDAS=1 node --test tests/api/f2x-mejoras-backend.api.test.mjs` contra el entorno de pruebas (tenant `sdd-test`), ejecutado por Harold Avenia en la rama `feat/142-tipos-vehiculo`. Salida local en `.tmp/f2x.txt` (no versionada). 4 pass, 13 fail, como se esperaba con las BCK en «Propuesta».

| Sonda | Resultado | Qué muestra |
| --- | --- | --- |
| BCK-010 CA-1 | pass (falso positivo) | El tenant solo tenía los dos tipos de la sonda; CA-2 muestra que `q` se ignora. Corregida: crea un tipo testigo que no coincide |
| BCK-010 CA-2 | fail | `?q=&sort=name,desc` devuelve todos los tipos en orden ascendente: `q` y `sort` se ignoran |
| BCK-010 CA-3 | fail: 200 | `sort=noExiste` no da 400: el listado no valida `sort` |
| BCK-010 CA-4 | fail: 200 | `q` de 81 caracteres no da 422 |
| BCK-010 CA-5 | fail | Documentación sin `resource-types` en «Ordenamiento» |
| BCK-011 CA-1 | fail: 404 | No existe el catálogo `ResourceCategory` |
| BCK-011 CA-2 | fail: 201 | Acepta cualquier `category` |
| BCK-011 CA-3 | pass (falso positivo) | Sin catálogo la sonda usaba «van». Corregida: exige que el catálogo exista |
| BCK-011 CA-4 | fail | Guía §14 sin `ResourceCategory` |
| BCK-012 CA-1 | fail: 201 | Acepta `restriction.minWeight > maxWeight` |
| BCK-012 CA-2 | fail: 201 | Acepta `capacity.weight` negativo |
| BCK-012 CA-3 | fail: 201 | Acepta dos activos con el mismo nombre |
| BCK-012 CA-4 | pass (falso positivo) | Sin unicidad cualquier nombre pasa. Corregida: exige el 409 previo |
| BCK-013 CA-1 | fail | Unidad de `gasMileage` sin documentar |
| BCK-013 CA-2 | pass | `PUT` reemplaza: el `gasMileage` omitido queda `null`. Solo falta documentarlo |
| BCK-013 CA-3 | fail | `endpoints.md` dice `isActive` en `DELETE /resource-types/{id}` |
| BCK-013 CA-4 | fail | La guía no dice si `details.ids` del 409 es completo |

Consecuencia para MAE-001: el servidor no valida rangos ni negativos, así que la validación del formulario (CA-4 y `min = 0` en los campos numéricos) es la única barrera hasta BCK-012; y como `PUT` reemplaza, enviar el registro completo (CA-5) es obligatorio.
