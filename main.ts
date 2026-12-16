const fs = require('node:fs');

const POW27 = new Float64Array(12);
POW27[0] = 1;
for (let i = 1; i < 12; i++) POW27[i] = POW27[i - 1] * 27;

function codeLength(code) {
  if (code < POW27[1]) return 1;
  if (code < POW27[2]) return 2;
  if (code < POW27[3]) return 3;
  if (code < POW27[4]) return 4;
  return 5;
}

function decodeLex(lex) {
  let word = '';
  let rest = lex;
  for (let k = 10; k >= 0; k--) {
    const place = POW27[k];
    const digit = Math.floor(rest / place);
    if (digit === 0) break;
    word += String.fromCharCode(96 + digit);
    rest -= digit * place;
  }
  return word;
}

function solve(text) {
  const n = text.length;
  const direct = new Uint32Array(531441);
  const directSeen = [];
  const longWords = new Map();

  let capacity = 0;
  let bits = 0;
  let mask = 0;
  let keys = null;
  let counts = null;
  let used = 0;

  function allocateTable() {
    capacity = n < 10000 ? 1024 : 65536;
    bits = n < 10000 ? 10 : 16;
    mask = capacity - 1;
    keys = new Float64Array(capacity);
    counts = new Uint32Array(capacity);
  }

  function growTable() {
    const oldCapacity = capacity;
    const oldKeys = keys;
    const oldCounts = counts;
    capacity *= 4;
    bits += 2;
    mask = capacity - 1;
    keys = new Float64Array(capacity);
    counts = new Uint32Array(capacity);
    for (let j = 0; j < oldCapacity; j++) {
      const key = oldKeys[j];
      if (key === 0) continue;
      let slot = Math.imul(key | 0, 0x9e3779b1) >>> (32 - bits);
      while (keys[slot] !== 0) slot = (slot + 1) & mask;
      keys[slot] = key;
      counts[slot] = oldCounts[j];
    }
  }

  let i = 0;
  while (i < n) {
    let c = text.charCodeAt(i);
    if (c <= 32) {
      i++;
      continue;
    }

    const start = i;
    let code = 0;
    let len = 0;
    while (len < 11 && i < n) {
      c = text.charCodeAt(i);
      if (c <= 32) break;
      code = code * 27 + (c - 96);
      len++;
      i++;
    }

    if (len === 11 && i < n && text.charCodeAt(i) > 32) {
      while (i < n) {
        c = text.charCodeAt(i);
        if (c <= 32) break;
        i++;
      }
      const word = text.slice(start, i);
      longWords.set(word, (longWords.get(word) || 0) + 1);
    } else if (len <= 4) {
      if (direct[code] === 0) directSeen.push(code);
      direct[code]++;
    } else {
      if (capacity === 0) allocateTable();
      else if (used * 2 >= capacity) growTable();
      const lex = code * POW27[11 - len];
      let slot = Math.imul(lex | 0, 0x9e3779b1) >>> (32 - bits);
      for (;;) {
        const key = keys[slot];
        if (key === 0) {
          keys[slot] = lex;
          counts[slot] = 1;
          used++;
          break;
        }
        if (key === lex) {
          counts[slot]++;
          break;
        }
        slot = (slot + 1) & mask;
      }
    }

    if (i < n) i++;
  }

  const bestCount = new Uint32Array(10);
  const bestKind = new Uint8Array(10);
  const bestLex = new Float64Array(10);
  const bestWord = new Array(10);
  let bestN = 0;

  function considerLex(lex, count) {
    let word = null;
    if (bestN === 10) {
      if (count < bestCount[9]) return;
      if (count === bestCount[9]) {
        if (bestKind[9] === 0) {
          if (lex >= bestLex[9]) return;
        } else {
          word = decodeLex(lex);
          if (word >= bestWord[9]) return;
        }
      }
    }
    if (word === null) word = decodeLex(lex);
    let pos = bestN < 10 ? bestN++ : 9;
    while (pos > 0) {
      const prev = pos - 1;
      let better;
      if (count !== bestCount[prev]) better = count > bestCount[prev];
      else if (bestKind[prev] === 0) better = lex < bestLex[prev];
      else better = word < bestWord[prev];
      if (!better) break;
      bestCount[pos] = bestCount[prev];
      bestKind[pos] = bestKind[prev];
      bestLex[pos] = bestLex[prev];
      bestWord[pos] = bestWord[prev];
      pos--;
    }
    bestCount[pos] = count;
    bestKind[pos] = 0;
    bestLex[pos] = lex;
    bestWord[pos] = word;
  }

  function considerString(word, count) {
    if (bestN === 10) {
      if (count < bestCount[9]) return;
      if (count === bestCount[9] && word >= bestWord[9]) return;
    }
    let pos = bestN < 10 ? bestN++ : 9;
    while (pos > 0) {
      const prev = pos - 1;
      let better;
      if (count !== bestCount[prev]) better = count > bestCount[prev];
      else better = word < bestWord[prev];
      if (!better) break;
      bestCount[pos] = bestCount[prev];
      bestKind[pos] = bestKind[prev];
      bestLex[pos] = bestLex[prev];
      bestWord[pos] = bestWord[prev];
      pos--;
    }
    bestCount[pos] = count;
    bestKind[pos] = 1;
    bestLex[pos] = 0;
    bestWord[pos] = word;
  }

  for (let k = 0; k < directSeen.length; k++) {
    const code = directSeen[k];
    const count = direct[code];
    if (bestN === 10 && count < bestCount[9]) continue;
    const len = codeLength(code);
    considerLex(code * POW27[11 - len], count);
  }

  if (capacity !== 0) {
    for (let j = 0; j < capacity; j++) {
      const key = keys[j];
      if (key === 0) continue;
      const count = counts[j];
      if (bestN === 10 && count < bestCount[9]) continue;
      considerLex(key, count);
    }
  }

  if (longWords.size !== 0) {
    longWords.forEach((count, word) => considerString(word, count));
  }

  let output = '';
  for (let k = 0; k < bestN; k++) {
    output += bestWord[k] + ' ' + bestCount[k] + '\n';
  }
  return output;
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const files = fs.readdirSync(inputDir);
let inputFile = null;
for (let i = 0; i < files.length; i++) {
  if (files[i].endsWith('.in')) {
    inputFile = files[i];
    break;
  }
}
if (inputFile === null) throw new Error('no .in file in input directory');
const id = inputFile.slice(0, -3);
const text = fs.readFileSync(inputDir + '/' + inputFile).toString('latin1');
fs.writeFileSync(outputDir + '/' + id + '.out', solve(text));
