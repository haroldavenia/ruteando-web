/**=========================================================
 * Module: api_client.js (FND-002)
 * Única puerta al backend /api/v1: resuelve con el cuerpo y rechaza con ApiError.
 * Páginas `{content,totalElements,totalPages,page,size}` → `{items,total,page,size,totalPages}`.
 =========================================================*/
(function () {
  'use strict';

  App.factory('ApiClient', ['$http', '$q', 'apiConfig', 'ApiError', function ($http, $q, apiConfig, ApiError) {

    function url(path) {
      if (typeof path !== 'string') {
        throw ApiError.client('INVALID_PATH', 'La ruta debe ser un texto relativo a ' + apiConfig.baseUrl);
      }
      var relative = path.charAt(0) === '/' ? path : '/' + path;
      var base = apiConfig.baseUrl;
      var repeatsBase = relative === base || /^[/?#]/.test(relative.slice(base.length)) && relative.indexOf(base) === 0;
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path) || repeatsBase) {
        throw ApiError.client('INVALID_PATH', 'Usa rutas relativas a ' + base + ': ' + path);
      }
      return base + relative;
    }

    function request(method, path, options) {
      options = options || {};
      var target;
      try {
        target = url(path);
      } catch (e) {
        // Mismo contrato que el resto de errores: la promesa se rechaza, nunca se lanza.
        return $q.reject(e);
      }
      var config = {
        method: method,
        url: target,
        params: options.params,
        data: options.data,
        headers: options.headers,
        timeout: options.timeout,
        apiV1: true
      };
      if (options.transformRequest) { config.transformRequest = options.transformRequest; }
      return $http(config).then(function (response) {
        // 201/202/204 sin cuerpo son éxito (RF-9).
        return response.data === '' || response.data === undefined ? null : response.data;
      }, function (response) {
        return $q.reject(ApiError.fromResponse(response));
      });
    }

    function normalizePage(body) {
      if (Array.isArray(body)) {
        // Listado no paginado (p. ej. /zones): una sola página con todos los elementos.
        return { items: body, total: body.length, page: 0, size: body.length, totalPages: 1 };
      }
      body = body || {};
      var items = body.content || [];
      var page = body.page !== undefined ? body.page : (body.number !== undefined ? body.number : 0);
      return {
        items: items,
        total: body.totalElements !== undefined ? body.totalElements : items.length,
        page: page,
        size: body.size !== undefined ? body.size : items.length,
        totalPages: body.totalPages !== undefined ? body.totalPages : 1
      };
    }

    /** Valida `campo` o `campo,asc|desc` contra la lista blanca del listado. */
    function sortParam(resource, sort) {
      if (!sort) { return undefined; }
      var allowed = Object.prototype.hasOwnProperty.call(apiConfig.sortable, resource) ? apiConfig.sortable[resource] : null;
      var parts = String(sort).split(',');
      var dirOk = parts.length === 1 || (parts.length === 2 && /^(asc|desc)$/.test(parts[1]));
      if (!allowed || allowed.indexOf(parts[0]) < 0 || !dirOk) {
        throw ApiError.client('INVALID_SORT', 'Orden no permitido en ' + resource + ': ' + sort, { allowed: allowed || [] });
      }
      return sort;
    }

    function resourceOf(path) {
      return path.replace(/^\//, '').split(/[/?]/)[0];
    }

    function page(path, options) {
      options = options || {};
      var params = angular.extend({}, options.params, {
        page: options.page || 0,
        size: options.size || apiConfig.pageSize
      });
      try {
        // La ruta se valida antes que el orden: una ruta no textual o absoluta rechaza con INVALID_PATH.
        url(path);
        params.sort = sortParam(resourceOf(path), options.sort);
      } catch (e) {
        return $q.reject(e);
      }
      return request('GET', path, { params: params }).then(normalizePage);
    }

    /** Entero >= 1 o, si el valor es negativo, cero, no numérico o infinito, el valor por defecto (decimal → truncado). */
    function positiveInt(value, fallback) {
      var n = Math.floor(Number(value));
      return isFinite(n) && n >= 1 ? n : fallback;
    }

    /**
     * Recorre páginas hasta `max` elementos; `truncated` avisa si quedó información fuera (elementos descartados,
     * totalElements mayor que el tope o páginas sin leer). Un `max` no válido usa apiConfig.listAllMax.
     */
    function listAll(path, options) {
      options = options || {};
      var max = positiveInt(options.max, apiConfig.listAllMax);
      var size = options.pageSize || 100;
      var items = [];

      function next(index) {
        return page(path, { page: index, size: size, sort: options.sort, params: options.params }).then(function (result) {
          items = items.concat(result.items);
          if (items.length >= max) {
            // truncated también si se descartan elementos o quedan páginas aunque totalElements no supere el tope.
            var truncated = items.length > max || result.total > max || index + 1 < result.totalPages;
            return { items: items.slice(0, max), total: result.total, truncated: truncated };
          }
          if (index + 1 >= result.totalPages || result.items.length === 0) {
            return { items: items, total: result.total, truncated: false };
          }
          return next(index + 1);
        });
      }
      return next(0);
    }

    /**
     * Ejecuta fn(id) para cada id con concurrencia limitada; no rechaza por los fallos de fn (van a `failed`).
     * Solo rechaza, con ApiError INVALID_ARGUMENT y sin llamar a fn, si `ids` no es un arreglo.
     * Una concurrencia no numérica o < 1 usa apiConfig.bulkConcurrency; una decimal se trunca.
     */
    function runBulk(ids, fn, options) {
      if (!Array.isArray(ids)) {
        return $q.reject(ApiError.client('INVALID_ARGUMENT', 'ids debe ser un arreglo'));
      }
      var concurrency = positiveInt(options && options.concurrency, apiConfig.bulkConcurrency);
      var queue = ids.slice();
      var ok = [];
      var failed = [];
      var deferred = $q.defer();
      var running = 0;

      function launch() {
        if (!queue.length && running === 0) {
          deferred.resolve({ ok: ok, failed: failed });
          return;
        }
        while (running < concurrency && queue.length) {
          start(queue.shift());
        }
      }
      function start(id) {
        running++;
        $q.when().then(function () { return fn(id); }).then(function (value) {
          ok.push({ id: id, value: value });
        }, function (error) {
          failed.push({ id: id, error: ApiError.fromResponse(error) });
        }).then(function () {
          running--;
          launch();
        });
      }
      launch();
      return deferred.promise;
    }

    /**
     * Borrado por lote (M1): POST /{recurso}/batch-delete en bloques de apiConfig.batchMax, en orden.
     * Resuelve { results, deleted, notFound, conflicts:[{id, error:ApiError}] }; un 4xx/5xx de un bloque rechaza
     * con su ApiError y `error.partial` = lo ya resuelto + `pending` (ids del bloque fallido y siguientes).
     * Recurso (con o sin barras) e ids inválidos rechazan con ApiError INVALID_ARGUMENT sin pedir.
     */
    function batchDelete(resource, ids) {
      var name = typeof resource === 'string' ? resource.replace(/^\/+|\/+$/g, '') : '';
      if (!/^[a-z0-9][a-z0-9-]*$/i.test(name)) {
        return $q.reject(ApiError.client('INVALID_ARGUMENT', 'Recurso no válido para batch-delete: ' + resource));
      }
      var validIds = Array.isArray(ids) && ids.every(function (id) { return typeof id === 'string' && id !== ''; });
      if (!validIds) {
        return $q.reject(ApiError.client('INVALID_ARGUMENT', 'ids debe ser un arreglo de textos no vacíos'));
      }
      var chunks = [];
      for (var i = 0; i < ids.length; i += apiConfig.batchMax) {
        chunks.push(ids.slice(i, i + apiConfig.batchMax));
      }
      var summary = { results: [], deleted: [], notFound: [], conflicts: [] };

      function next(index) {
        if (index >= chunks.length) { return $q.when(summary); }
        return request('POST', '/' + name + '/batch-delete', { data: { ids: chunks[index] } }).then(function (body) {
          ((body && body.results) || []).forEach(function (r) {
            summary.results.push(r);
            if (r.status === 'deleted') { summary.deleted.push(r.id); }
            else if (r.status === 'not_found') { summary.notFound.push(r.id); }
            else {
              var e = r.error || {};
              summary.conflicts.push({ id: r.id, error: new ApiError(409, e.code || 'CONFLICT', e.message, { details: e.details }) });
            }
          });
          return next(index + 1);
        }, function (error) {
          error.partial = angular.extend({ pending: ids.slice(index * apiConfig.batchMax) }, summary);
          return $q.reject(error);
        });
      }
      return next(0);
    }

    return {
      request: request,
      batchDelete: batchDelete,
      get: function (path, params) { return request('GET', path, { params: params }); },
      post: function (path, data, options) { return request('POST', path, angular.extend({ data: data }, options)); },
      put: function (path, data, options) { return request('PUT', path, angular.extend({ data: data }, options)); },
      patch: function (path, data, options) { return request('PATCH', path, angular.extend({ data: data }, options)); },
      del: function (path, params) { return request('DELETE', path, { params: params }); },
      page: page,
      listAll: listAll,
      runBulk: runBulk,
      normalizePage: normalizePage,
      sortParam: sortParam
    };
  }]);
})();
