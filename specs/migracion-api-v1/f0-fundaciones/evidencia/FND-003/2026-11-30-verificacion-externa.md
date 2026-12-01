# Verificación externa — FND-003 ciclo 2 — Harold Avenia — commit 11784cb9


## npm test
```

Γ£ö [FND-002 CA-18] OTP_DELIVERY_FAILED tiene texto propio, distinto del gen├⌐rico de 
502, en es, en y es_AR (1.1309ms)
Γä╣ pass 62
Γä╣ fail 0


```

## npm run test:unit
```

[32mTOTAL: 108 SUCCESS[39m


```

## npm run test:integration
```

[32mTOTAL: 19 SUCCESS[39m


```

## npm run test:e2e
```

  7 passed (7.5s)


```

## test:api (backend real, de uno en uno)
```

Γä╣ pass 6
Γä╣ fail 0
Γä╣ skipped 0


```
Fixture get__master-domains.json recapturado con: node --% tests/tools/capture-fixture.mjs GET /master-domains --name get__master-domains (commit 9e8182e4).

## Cobertura global

Statements   : 97.71% ( 513/525 )
Branches     : 97.88% ( 462/472 )
Functions    : 99.34% ( 151/152 )
Lines        : 97.41% ( 453/465 )



Γä╣ all files | 100.00 |    92.39 |  100.00 | 



## coverage:diff

> ruteando-web@0.0.0 coverage:diff
> node tools/diff-coverage.mjs --lcov coverage/lcov.info --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" --base angularjs-main

### Cobertura de c├│digo nuevo o modificado

**100%** (72/72 l├¡neas) ΓÇö umbral 90% ΓåÆ PASA

| Archivo | Cubiertas | Total | En LCOV |
| --- | ---: | ---: | :---: |
| `master/js/modules/filters/domain_label.js` | 1 | 1 | s├¡ |
| `master/js/modules/services/master_domains.js` | 28 | 28 | s├¡ |
| `master/js/modules/services/units.js` | 43 | 43 | s├¡ |

## Cobertura por archivo de la §3
- master/js/modules/filters/domain_label.js: 7/7 (100.0 %)
- master/js/modules/services/master_domains.js: 46/46 (100.0 %)
- master/js/modules/services/units.js: 63/63 (100.0 %)
