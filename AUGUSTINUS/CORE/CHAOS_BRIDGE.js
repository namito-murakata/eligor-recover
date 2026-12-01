'use strict';

const fs = require('fs');
const path = require('path');

const ZERO = '/root/ZERO_CORE';
const SPEC = path.join(ZERO,
  'ZERO_ABYSS_CHAOS_XYZ_CANONICAL_SPEC.md');

const EXPECTED = [
  'capture',
  'export',
  'restore',
  'inspect'
];

function findWallet() {
  const candidates = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, {
      withFileTypes: true
    })) {
      if (entry.name === 'node_modules' ||
          entry.name === '.git') continue;

      const file = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(file);
        continue;
      }

      if (!entry.isFile() ||
          !/\.js$/.test(entry.name) ||
          !/(chaos|abyss)/i.test(entry.name)) continue;

      const source = fs.readFileSync(file, 'utf8');

      if (source.includes('ZERO_ABYSS_WALLET') ||
          source.includes('ZERO_ABYSS_CHAOS_WALLET.v1')) {
        candidates.push(file);
      }
    }
  }

  walk(ZERO);

  for (const file of candidates) {
    try {
      const loaded = require(file);
      const api =
        loaded.ZERO_ABYSS_WALLET ||
        loaded.default ||
        loaded;

      if (api && EXPECTED.every(
        key => typeof api[key] === 'function'
      )) {
        return { file, api };
      }

      const globalApi = global.ZERO_ABYSS_WALLET;

      if (globalApi && EXPECTED.every(
        key => typeof globalApi[key] === 'function'
      )) {
        return { file, api: globalApi };
      }
    } catch (_) {
      // Failed loading is not proof of absence.
    }
  }

  return null;
}

function attach(kernel) {
  if (!fs.existsSync(SPEC)) {
    throw Error('CANONICAL_SPEC_NOT_FOUND');
  }

  const result = findWallet();

  if (!result) {
    return Object.freeze({
      status: 'SOURCE_NOT_FOUND',
      verification: 'UNKNOWN',
      inspect: () => ({
        status: 'SOURCE_NOT_FOUND',
        verification: 'UNKNOWN',
        mutation: 'NONE'
      })
    });
  }

  const api = result.api;

  const adapter = {
    status: 'INTERNAL_BRIDGE_BOUND',
    source: result.file,

    capture: (...args) => api.capture(...args),
    export: (...args) => api.export(...args),
    restore: (...args) => api.restore(...args),
    inspect: (...args) => api.inspect(...args),

    verification: 'API_BOUND_NOT_CRYPTOGRAPHICALLY_VERIFIED'
  };

  kernel.chaosXYZ = Object.freeze(adapter);

  return Object.freeze({
    status: 'INTERNAL_BRIDGE_BOUND',
    verification: adapter.verification,
    inspect: () => ({
      status: 'INTERNAL_BRIDGE_BOUND',
      verification: adapter.verification,
      source: result.file,
      methods: EXPECTED,
      parameters: {
        phi: '1.814',
        psi: '2.810',
        omega: '3.817',
        exponent: '75928'
      },
      wallet: api.inspect()
    })
  });
}

module.exports = { attach };
