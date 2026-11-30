# Verificación externa — FND-003 — Harold Avenia — commit 73cc3a51


## npm test
```

Γ£ö [FND-002 CA-18] OTP_DELIVERY_FAILED tiene texto propio, distinto del gen├⌐rico de 502, en es, en y es_AR 
(0.6383ms)
Γä╣ pass 62
Γä╣ fail 0


```

## npm run test:unit -- --spec FND-003
```

[32mTOTAL: 28 SUCCESS[39m


```

## npm run test:integration
```

[32mTOTAL: 19 SUCCESS[39m


```

## npm run test:e2e
```

  7 passed (9.4s)


```

## coverage:diff

> ruteando-web@0.0.0 coverage:diff
> node tools/diff-coverage.mjs --lcov coverage/lcov.info --threshold 90 --include "^((master/js|server|tools)/.*|master/[^/]+)\.(c|m)?js$" --exclude "(^|/)(node_modules|bower_components|tests?|coverage)/|\.(test|spec)\.(c|m)?js$|^server/legacy-satellizer\.js$|^master/gulpfile\.js$" --base angularjs-main

### Cobertura de c├│digo nuevo o modificado

N/A: el diff no contiene l├¡neas ejecutables de c├│digo fuente.

## Cobertura por archivo de la §3
- master/js/modules/filters/domain_label.js: 6/6 (100.0 %)
- master/js/modules/services/master_domains.js: 33/33 (100.0 %)
- master/js/modules/services/units.js: 46/46 (100.0 %)
