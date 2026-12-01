/**=========================================================
 * Module: domain_label.js (FND-003)
 * {{ pkg.status | domainLabel:'PackageStatus' }}
 =========================================================*/
(function () {
  'use strict';

  App.filter('domainLabel', ['MasterDomains', function (MasterDomains) {
    function domainLabel(key, code) {
      if (key === null || key === undefined || key === '') { return ''; }
      // Sin código de dominio no hay catálogo que consultar: se muestra la clave sin pedir nada.
      if (typeof code !== 'string' || code === '') { return key; }
      return MasterDomains.labelNow(code, key);
    }
    domainLabel.$stateful = true;
    return domainLabel;
  }]);
})();
