'use strict';

const crypto = require('crypto');

const SPEC = Object.freeze({
  schema: 'AUGUSTINUS_WORD_KERNEL.v1',
  architecture: 'DUAL_WORD',
  word32: Object.freeze({
    bits: 32,
    signed: false,
    min: '0',
    max: '4294967295'
  }),
  word64: Object.freeze({
    bits: 64,
    signed: false,
    min: '0',
    max: '18446744073709551615'
  }),
  overflow: 'REJECT',
  coercion: 'FORBIDDEN',
  unknown: 'PRESERVE'
});

function parse(bits, value) {
  if (typeof value !== 'string' &&
      typeof value !== 'bigint') {
    throw Error('INVALID_INTEGER_TYPE');
  }

  const text = String(value);

  if (!/^(0|[1-9][0-9]*)$/.test(text)) {
    throw Error('INVALID_INTEGER_FORMAT');
  }

  const n = BigInt(text);
  const max = (1n << BigInt(bits)) - 1n;

  if (n > max) throw Error('INTEGER_OUT_OF_RANGE');

  return n;
}

function encode(bits, value) {
  return parse(bits, value).toString();
}

function add(bits, a, b) {
  const max = (1n << BigInt(bits)) - 1n;
  const result = parse(bits, a) + parse(bits, b);

  if (result > max) throw Error('OVERFLOW_REJECTED');

  return result.toString();
}

function subtract(bits, a, b) {
  const result = parse(bits, a) - parse(bits, b);

  if (result < 0n) throw Error('UNDERFLOW_REJECTED');

  return result.toString();
}

function inspect() {
  return {
    schema: SPEC.schema,
    architecture: SPEC.architecture,
    word32: SPEC.word32,
    word64: SPEC.word64,
    overflow: SPEC.overflow,
    coercion: SPEC.coercion,
    unknown: SPEC.unknown
  };
}

function selfTest() {
  const tests = {
    word32_max:
      encode(32, '4294967295') === '4294967295',

    word64_max:
      encode(64, '18446744073709551615') ===
      '18446744073709551615',

    word32_overflow: false,
    word64_overflow: false,
    underflow: false,
    addition: add(32, '10', '20') === '30'
  };

  try {
    encode(32, '4294967296');
  } catch (e) {
    tests.word32_overflow =
      e.message === 'INTEGER_OUT_OF_RANGE';
  }

  try {
    encode(64, '18446744073709551616');
  } catch (e) {
    tests.word64_overflow =
      e.message === 'INTEGER_OUT_OF_RANGE';
  }

  try {
    subtract(32, '0', '1');
  } catch (e) {
    tests.underflow =
      e.message === 'UNDERFLOW_REJECTED';
  }

  return {
    tests,
    passed: Object.values(tests).every(v => v === true)
  };
}

module.exports = Object.freeze({
  SPEC,
  encode,
  add,
  subtract,
  inspect,
  selfTest
});
