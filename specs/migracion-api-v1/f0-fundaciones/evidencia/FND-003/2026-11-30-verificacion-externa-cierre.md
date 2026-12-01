# Verificación externa de cierre — FND-003 — Harold Avenia — commit d09e67f3


## npm test
```

Γ£ö [FND-002 CA-18] OTP_DELIVERY_FAILED tiene texto propio, distinto del gen├⌐rico de 
502, en es, en y es_AR (0.8333ms)
Γä╣ pass 62
Γä╣ fail 0


```

## npm run test:unit
```

[32mTOTAL: 125 SUCCESS[39m


```

## npm run test:integration
```

[32mTOTAL: 19 SUCCESS[39m


```

## npm run test:e2e
```

  7 passed (6.3s)


```

## coverage:diff

> ruteando-web@0.0.0 coverage:diff
> node tools/diff-coverage.mjs --lcov coverage/lcov.info --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" --base angularjs-main

### Cobertura de c├│digo nuevo o modificado

**98.18%** (108/110 l├¡neas) ΓÇö umbral 90% ΓåÆ PASA

| Archivo | Cubiertas | Total | En LCOV |
| --- | ---: | ---: | :---: |
| `master/js/modules/filters/domain_label.js` | 1 | 1 | s├¡ |
| `master/js/modules/services/master_domains.js` | 30 | 30 | s├¡ |
| `master/js/modules/services/units.js` | 77 | 79 | s├¡ |

<details><summary>L├¡neas no cubiertas</summary>

- `master/js/modules/services/units.js:77`
- `master/js/modules/services/units.js:78`

</details>
