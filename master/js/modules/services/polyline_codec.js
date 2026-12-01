/**=========================================================
 * Module: polyline_codec.js (FND-004)
 * Polilíneas codificadas (precisión 5 de Google/OSRM o 6 de OSRM polyline6) ↔ {lat,lng}[].
 * Falla pronto ante datos inválidos: nunca convierte una entrada corrupta en coordenadas.
 =========================================================*/
(function () {
  'use strict';

  App.factory('PolylineCodec', [function () {

    // Una coordenada de hasta ±180° con precisión 6 cabe en 6 bloques de 5 bits (±1,8e8 × 2 < 2^30: shift máximo 25).
    var MAX_SHIFT = 25;

    /** Solo precisión 5 (por defecto) o 6; cualquier otro valor es un error del llamador. */
    function factorOf(precision) {
      var p = precision === undefined ? 5 : precision;
      if (p !== 5 && p !== 6) { throw new RangeError('Precisión no soportada: ' + precision); }
      return Math.pow(10, p);
    }

    /** Lanza si el punto no es {lat,lng} numérico, finito y en rango WGS84. */
    function assertPoint(p) {
      if (!p || typeof p !== 'object') { throw new TypeError('Se esperaba un punto {lat, lng}'); }
      if (typeof p.lat !== 'number' || typeof p.lng !== 'number' || !isFinite(p.lat) || !isFinite(p.lng) ||
        p.lat < -90 || p.lat > 90 || p.lng < -180 || p.lng > 180) {
        throw new RangeError('Coordenadas fuera de rango: ' + p.lat + ', ' + p.lng);
      }
    }

    /**
     * Texto → {lat,lng}[]. No valida el rango del resultado (eso lo hace GeoUtils.line), pero sí el alfabeto
     * (ASCII 63..126), el truncado y la longitud de cada valor.
     */
    function decode(str, precision) {
      if (typeof str !== 'string') { throw new TypeError('Se esperaba una polilínea (string)'); }
      var factor = factorOf(precision);
      var points = [];
      var index = 0;
      var lat = 0;
      var lng = 0;

      function next() {
        var result = 0;
        var shift = 0;
        var byte;
        do {
          if (index >= str.length) { throw new Error('Polilínea truncada'); }
          if (shift > MAX_SHIFT) { throw new Error('Polilínea inválida: valor demasiado largo en la posición ' + index); }
          var code = str.charCodeAt(index++);
          if (code < 63 || code > 126) { throw new Error('Polilínea inválida: carácter no permitido en la posición ' + (index - 1)); }
          byte = code - 63;
          result |= (byte & 0x1f) << shift;
          shift += 5;
        } while (byte >= 0x20);
        return (result & 1) ? ~(result >> 1) : (result >> 1);
      }

      while (index < str.length) {
        lat += next();
        lng += next();
        points.push({ lat: lat / factor, lng: lng / factor });
      }
      return points;
    }

    function encodeValue(value) {
      value = value < 0 ? ~(value << 1) : (value << 1);
      var out = '';
      while (value >= 0x20) {
        out += String.fromCharCode((0x20 | (value & 0x1f)) + 63);
        value >>= 5;
      }
      return out + String.fromCharCode(value + 63);
    }

    /** {lat,lng}[] → texto. Lanza ante puntos ausentes, no finitos o fuera de rango. */
    function encode(points, precision) {
      if (!Array.isArray(points)) { throw new TypeError('Se esperaba una lista de puntos {lat, lng}'); }
      var factor = factorOf(precision);
      var lastLat = 0;
      var lastLng = 0;
      return points.map(function (p) {
        assertPoint(p);
        var lat = Math.round(p.lat * factor);
        var lng = Math.round(p.lng * factor);
        var chunk = encodeValue(lat - lastLat) + encodeValue(lng - lastLng);
        lastLat = lat;
        lastLng = lng;
        return chunk;
      }).join('');
    }

    return { decode: decode, encode: encode };
  }]);
})();
