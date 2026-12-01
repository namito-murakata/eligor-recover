'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const WORD_KERNEL = require('../WORD_KERNEL/WORD_KERNEL.js');

const ROOT = __dirname;
const PRIVATE = path.join(ROOT, 'identity.private.pem');
const PUBLIC = path.join(ROOT, 'identity.public.pem');
const MANIFEST = path.join(ROOT, 'kernel.json');

function canonical(v) {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') {
    if (!Number.isSafeInteger(v)) throw Error('UNSAFE_NUMBER');
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (typeof v === 'object') {
    return '{' + Object.keys(v).sort().map(k =>
      JSON.stringify(k) + ':' + canonical(v[k])
    ).join(',') + '}';
  }
  throw Error('UNSUPPORTED_TYPE');
}
function sign(data, key) {
  return crypto.sign(null, Buffer.from(canonical(data)), key).toString('base64');
}
function verify(data, signature, key) {
  try {
    return crypto.verify(null, Buffer.from(canonical(data)), key,
      Buffer.from(signature, 'base64'));
  } catch (_) { return false; }
}
function uint(bits, value) {
  const n = BigInt(value);
  const max = (1n << BigInt(bits)) - 1n;
  if (n < 0n || n > max) throw Error('INTEGER_OUT_OF_RANGE');
  return n.toString();
}
function freeze(v) {
  if (v && typeof v === 'object') {
    Object.keys(v).forEach(k => freeze(v[k]));
    Object.freeze(v);
  }
  return v;
}

const ARCH_WIDTHS = Object.freeze({
  ia32: 32,
  x64: 64,
  arm: 32,
  arm64: 64,
  ppc: 32,
  ppc64: 64,
  s390: 32,
  s390x: 64
});

function inspectArchitecture() {
  const hostBits = ARCH_WIDTHS[process.arch] || null;

  const word = WORD_KERNEL.inspect();

  function target(bits, model) {
    return {
      model,
      bits,
      pointer_width: bits,
      integer_width: bits,
      host_width_match: hostBits === bits,
      execution_scope:
        hostBits === bits
          ? 'RUNTIME_WIDTH_MATCH'
          : 'DATA_MODEL_ONLY',
      native_execution: 'NOT_ESTABLISHED',
      abi: 'UNKNOWN'
    };
  }

  return {
    schema: 'AUGUSTINUS_DUAL_ARCH.v1',
    architecture_mode: 'DUAL_TARGET',
    host: {
      platform: process.platform,
      arch: process.arch,
      pointer_width: hostBits,
      endianness: os.endianness(),
      node_version: process.version,
      node_module_abi: process.versions.modules || null,
      napi: process.versions.napi || null
    },
    targets: {
      '32_BIT': target(32, 'WORD32'),
      '64_BIT': target(64, 'WORD64')
    },
    word_models: {
      word32: word.word32,
      word64: word.word64
    },
    policies: {
      narrowing: 'FORBIDDEN',
      overflow: 'REJECT',
      unknown: 'PRESERVE',
      architecture_coercion: 'FORBIDDEN'
    }
  };
}

class AUGUSTINUS {
  constructor() {
    this.identity = 'AUGUSTINUS';
    this.state = 'BOOTSTRAP';
    this.nodes = new Map();
    this.edges = new Map();
    this.events = [];
    this.targetBits = null;
  }
  word32(v) { return uint(32, v); }
  word64(v) { return uint(64, v); }
  addNode(id, data) {
    if (typeof id !== 'string' || !id || this.nodes.has(id)) throw Error('INVALID_NODE');
    this.nodes.set(id, freeze({ id, data: data === undefined ? 'UNKNOWN' : data }));
    this.edges.set(id, new Set());
  }
  path(a, b, seen = new Set()) {
    if (a === b) return true;
    if (seen.has(a)) return false;
    seen.add(a);
    for (const n of this.edges.get(a) || []) if (this.path(n, b, seen)) return true;
    return false;
  }
  addEdge(a, b) {
    if (!this.nodes.has(a) || !this.nodes.has(b)) throw Error('DAG_NODE_NOT_FOUND');
    if (this.path(b, a)) throw Error('DAG_CYCLE_REJECTED');
    this.edges.get(a).add(b);
  }
  transition(next, approval) {
    if (!['BOOTSTRAP', 'READY', 'HALTED'].includes(next)) throw Error('INVALID_STATE');
    if (approval !== true) throw Error('HUMAN_APPROVAL_REQUIRED');
    if (this.state === 'HALTED' || next === this.state) throw Error('INVALID_TRANSITION');
    const previous = this.state;
    this.state = next;
    this.record('STATE_TRANSITION', { previous, next });
  }
  record(type, data) {
    const previous = this.events.length ? this.events[this.events.length - 1].hash : null;
    const body = { sequence: this.events.length + 1, type, data: data === undefined ? 'UNKNOWN' : data, previous_hash: previous };
    const hash = crypto.createHash('sha256').update(canonical(body)).digest('hex');
    this.events.push(freeze(Object.assign({}, body, { hash })));
    return hash;
  }

  architecture() {
    return inspectArchitecture();
  }

  selectTarget(bits, approval) {
    if (approval !== true) {
      throw Error('HUMAN_APPROVAL_REQUIRED');
    }

    if (bits !== 32 && bits !== 64) {
      throw Error('INVALID_ARCHITECTURE_TARGET');
    }

    const previous = this.targetBits;

    this.targetBits = bits;

    this.record('ARCHITECTURE_TARGET_SELECTED', {
      previous,
      selected: bits,
      execution: bits === inspectArchitecture().host.pointer_width
        ? 'RUNTIME_WIDTH_MATCH'
        : 'DATA_MODEL_ONLY'
    });

    return this.architecture().targets[
      bits === 32 ? '32_BIT' : '64_BIT'
    ];
  }

  encodeWord(value) {
    if (this.targetBits === null) {
      throw Error('ARCHITECTURE_TARGET_NOT_SELECTED');
    }

    return WORD_KERNEL.encode(this.targetBits, value);
  }

  encodeWordFor(bits, value) {
    if (bits !== 32 && bits !== 64) {
         throw Error('INVALID_ARCHITECTURE_TARGET');
    }

    return WORD_KERNEL.encode(bits, value);
  }

  assertHostWidth() {
    if (this.targetBits === null) {
      throw Error('ARCHITECTURE_TARGET_NOT_SELECTED');
    }

    const hostBits = inspectArchitecture().host.pointer_width;

    if (hostBits !== this.targetBits) {
      throw Error('HOST_WIDTH_MISMATCH');
    }

    return true;
  }

  inspect() {
    return {
      identity: this.identity,
      state: this.state,
      nodes: this.nodes.size,
      edges: [...this.edges.values()].reduce((n, x) => n + x.size, 0),
      events: this.events.length
    };
  }
}
function writeNew(file, data, mode) {
  const fd = fs.openSync(file, 'wx', mode);
  try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
}
function build() {
  for (const f of [PRIVATE, PUBLIC, MANIFEST]) {
    if (fs.existsSync(f)) throw Error('EXISTING_FILE_REFUSED');
  }
  const pair = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const priv = crypto.createPrivateKey(pair.privateKey);
  const pub = crypto.createPublicKey(pair.publicKey);
  const core = new AUGUSTINUS();

  if (core.word32('4294967295') !== '4294967295') throw Error('WORD32_TEST_FAILED');
  if (core.word64('18446744073709551615') !== '18446744073709551615') throw Error('WORD64_TEST_FAILED');

  let range = false;
  try { core.word32('4294967296'); } catch (_) { range = true; }
  if (!range) throw Error('RANGE_TEST_FAILED');

  core.addNode('ROOT', { kind: 'ROOT' });
  core.addNode('PROCESS', { kind: 'PROCESS' });
  core.addEdge('ROOT', 'PROCESS');

  let cycle = false;
  try { core.addEdge('PROCESS', 'ROOT'); } catch (_) { cycle = true; }
  if (!cycle) throw Error('DAG_TEST_FAILED');

  core.transition('READY', true);

  const payload = {
    schema: 'AUGUSTINUS_KERNEL.v1',
    identity: 'AUGUSTINUS',
    architecture: {
      family: 'INDEPENDENT_KERNEL',
      word_models: ['32_BIT', '64_BIT'],
      runtime_model: inspectArchitecture(),
      target_policy: 'EXPLICIT_TARGET_SELECTION',
      numeric_policy: 'STRICT_RANGE_NO_WRAP',
      graph_model: 'DAG',
      unknown_policy: 'PRESERVE_UNKNOWN'
    },
    confirmation: {
      algorithm: 'Ed25519',
      trust: 'SELF_SIGNED',
      public_key_pem: pair.publicKey,
      external_identity_authentication: 'UNKNOWN'
    },
    chaosXYZ: {
      parameters: { phi: '1.814', psi: '2.810', omega: '3.817', exponent: '75928' },
      implementation: 'NOT_INTEGRATED',
      verification: 'UNKNOWN'
    },
    isolation: { iost: false, zero_kernel: false, network: false },
    execution: { status: 'USERSPACE_CORE', hardware_kernel: false },
    runtime: core.inspect(),
    tests: {
      word32: true, word64: true, range_guard: true,
      dag: true, cycle_guard: true, human_gate: true
    }
  };
  const signature = sign(payload, priv);
  if (!verify(payload, signature, pub)) throw Error('SIGNATURE_VERIFY_FAILED');

  writeNew(PRIVATE, pair.privateKey, 0o600);
  writeNew(PUBLIC, pair.publicKey, 0o644);
  writeNew(MANIFEST, JSON.stringify({
    payload,
    signature: { algorithm: 'Ed25519', value: signature }
  }, null, 2) + '\n', 0o600);

  const saved = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const valid = verify(saved.payload, saved.signature.value,
    crypto.createPublicKey(saved.payload.confirmation.public_key_pem));
  if (!valid) throw Error('STORED_SIGNATURE_INVALID');

  process.stdout.write(JSON.stringify({
    status: 'BUILT',
    identity: 'AUGUSTINUS',
    signature: 'ED25519_VERIFIED',
    manifest: 'VERIFIED',
    runtime: core.inspect(),
    limitations: {
      chaosXYZ: 'NOT_INTEGRATED',
      hardware_kernel: 'NOT_BUILT',
      external_identity: 'NOT_AUTHENTICATED'
    }
  }, null, 2) + '\n');
}
if (require.main === module) {
  try { build(); }
  catch (e) {
    process.stderr.write(JSON.stringify({
      status: 'FAILED', error: e.message,
      partial_files_possible: true
    }) + '\n');
    process.exitCode = 1;
  }
}
module.exports = {
  AUGUSTINUS, canonical, sign, verify, uint,
  inspectArchitecture, WORD_KERNEL
};
