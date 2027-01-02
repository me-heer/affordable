'use strict';

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function createFakeChrome(initial = {}) {
  const store = { sync: {}, local: {} };
  const failures = { sync: null, local: null };
  const listeners = new Set();
  let lastError;

  if (initial.sync) store.sync = clone(initial.sync);
  if (initial.local) store.local = clone(initial.local);

  function fireChange(areaName, changes) {
    for (const listener of [...listeners]) listener(changes, areaName);
  }

  function respond(callback, areaName, produce) {
    if (failures[areaName]) {
      const error = new Error(failures[areaName]);
      if (typeof callback === 'function') {
        lastError = { message: failures[areaName] };
        try {
          callback(undefined);
        } finally {
          lastError = undefined;
        }
        return undefined;
      }
      return Promise.reject(error);
    }
    const result = produce();
    if (typeof callback === 'function') {
      callback(result);
      return undefined;
    }
    return Promise.resolve(result);
  }

  function makeArea(areaName) {
    return {
      get(keys, callback) {
        return respond(callback, areaName, () => {
          const list = typeof keys === 'string' ? [keys]
            : Array.isArray(keys) ? keys
            : keys && typeof keys === 'object' ? Object.keys(keys)
            : Object.keys(store[areaName]);
          const result = {};
          for (const key of list) {
            if (Object.prototype.hasOwnProperty.call(store[areaName], key)) {
              result[key] = clone(store[areaName][key]);
            }
          }
          return result;
        });
      },
      set(items, callback) {
        return respond(callback, areaName, () => {
          const changes = {};
          for (const [key, value] of Object.entries(items || {})) {
            const oldValue = clone(store[areaName][key]);
            const newValue = clone(value);
            if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
              changes[key] = { oldValue, newValue };
            }
            store[areaName][key] = newValue;
          }
          if (Object.keys(changes).length > 0) fireChange(areaName, changes);
          return undefined;
        });
      },
    };
  }

  const chrome = {
    runtime: {
      get lastError() {
        return lastError;
      },
    },
    storage: {
      sync: makeArea('sync'),
      local: makeArea('local'),
      onChanged: {
        addListener(listener) {
          listeners.add(listener);
        },
        removeListener(listener) {
          listeners.delete(listener);
        },
      },
    },
  };

  return {
    chrome,
    store,
    setFailure(areaName, message) {
      failures[areaName] = message;
    },
    clearFailure(areaName) {
      failures[areaName] = null;
    },
    fireChange,
    listenerCount() {
      return listeners.size;
    },
  };
}

module.exports = { createFakeChrome };
