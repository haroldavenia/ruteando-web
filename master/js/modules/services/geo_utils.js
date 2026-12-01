/**=========================================================
 * Module: geo_utils.js (FND-004)
 * GeoJSON [lon,lat] ↔ dominio {lat,lng} ↔ EPSG:3857 (OpenLayers 3).
 =========================================================*/
(function () {
  'use strict';

  var EARTH_RADIUS = 6378137;

  App.factory('GeoUtils', ['PolylineCodec', function (PolylineCodec) {

    function valid(lat, lng) {
      return typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng) &&
        lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    /** Punto validado; -0 se normaliza a 0 (x + 0) para que ninguna salida arrastre el signo del cero. */
    function latLng(lat, lng) {
      if (!valid(lat, lng)) { throw new RangeError('Coordenadas fuera de rango: ' + lat + ', ' + lng); }
      return { lat: lat + 0, lng: lng + 0 };
    }

    /**
     * Contrato de errores: TypeError = forma incorrecta; RangeError = fuera de rango. Como en OpenLayers, las
     * coordenadas son arreglos [lon,lat] y el dominio usa objetos {lat,lng}: un arreglo aquí es un error de forma.
     */
    function requireObject(value, expected) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) { throw new TypeError('Se esperaba ' + expected); }
      return value;
    }

    /** [lon,lat] (GeoJSON, waypoints) → {lat,lng}. */
    function fromLonLat(coordinates) {
      if (!Array.isArray(coordinates) || coordinates.length < 2) { throw new TypeError('Se esperaba [lon, lat]'); }
      return latLng(coordinates[1], coordinates[0]);
    }

    function toLonLat(point) {
      var p = latLng(requireObject(point, 'un punto {lat, lng}').lat, point.lng);
      return [p.lng, p.lat];
    }

    /** { type:'Point', coordinates:[lon,lat] } → {lat,lng}; null si no hay geometría. */
    function fromGeoJson(geometry) {
      if (geometry === null || geometry === undefined) { return null; }
      if (geometry.type !== 'Point') { throw new TypeError('Se esperaba un GeoJSON Point'); }
      return fromLonLat(geometry.coordinates);
    }

    function toGeoJson(point) {
      return { type: 'Point', coordinates: toLonLat(point) };
    }

    /** Waypoint de jornada: `coordinates` es [lon,lat] sin wrapper. */
    function fromWaypoint(waypoint) {
      requireObject(waypoint, 'un waypoint');
      return fromLonLat(waypoint.coordinates);
    }

    /** Posición de flota: `longitude`/`latitude` planos. */
    function fromPosition(position) {
      requireObject(position, 'una posición');
      return latLng(position.latitude, position.longitude);
    }

    /**
     * LineString GeoJSON o polilínea codificada → {lat,lng}[]. Cada punto se valida en rango: una polyline6
     * decodificada con precisión 5 (o una polilínea corrupta) lanza RangeError en vez de dibujarse mal.
     */
    function line(geometry, precision) {
      // Solo null/undefined significan «sin geometría» (como fromGeoJson); false o 0 son entradas inválidas.
      // '' es una polilínea sin puntos, como en ol.format.Polyline#readGeometry('').
      if (geometry === null || geometry === undefined) { return []; }
      if (typeof geometry === 'string') {
        return PolylineCodec.decode(geometry, precision).map(function (p) { return latLng(p.lat, p.lng); });
      }
      if (typeof geometry !== 'object' || Array.isArray(geometry)) { throw new TypeError('Geometría de línea no soportada: ' + geometry); }
      if (geometry.type === 'LineString') {
        if (!Array.isArray(geometry.coordinates)) { throw new TypeError('LineString sin coordenadas'); }
        return geometry.coordinates.map(fromLonLat);
      }
      throw new TypeError('Geometría de línea no soportada: ' + geometry.type);
    }

    /**
     * {lat,lng} → [x,y] en EPSG:3857. Igual que ol.proj.fromLonLat dentro de ±85,0511287798°; fuera de ese rango
     * recorta la latitud al límite de EPSG:3857 (ol.proj.EPSG3857.EXTENT) para no producir ±Infinity en los polos.
     * Por eso toLonLat(toWebMercator(p)) no recupera latitudes polares.
     */
    function toWebMercator(point) {
      var p = latLng(requireObject(point, 'un punto {lat, lng}').lat, point.lng);
      var x = EARTH_RADIUS * p.lng * Math.PI / 180;
      var lat = Math.max(Math.min(p.lat, 85.0511287798), -85.0511287798);
      var y = EARTH_RADIUS * Math.log(Math.tan(Math.PI * (lat + 90) / 360));
      return [x, y];
    }

    return {
      isValid: valid,
      fromLonLat: fromLonLat,
      toLonLat: toLonLat,
      fromGeoJson: fromGeoJson,
      toGeoJson: toGeoJson,
      fromWaypoint: fromWaypoint,
      fromPosition: fromPosition,
      line: line,
      toWebMercator: toWebMercator
    };
  }]);
})();
