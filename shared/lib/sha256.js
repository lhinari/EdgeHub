/* SHA-256 -> base64, sans crypto.subtle (absent hors contexte sécurisé). */
function sha256b64(text) {
  var bytes = Array.from(new TextEncoder().encode(text)), bitLen = bytes.length * 8;
  var K = [], H = [], n = 2, i, j;
  function frac(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
  while (K.length < 64) {
    var prime = true;
    for (i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (prime) { if (H.length < 8) H.push(frac(Math.pow(n, 1 / 2))); K.push(frac(Math.pow(n, 1 / 3))); }
    n++;
  }
  bytes.push(128);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (i = 7; i >= 0; i--) bytes.push(Math.floor(bitLen / Math.pow(256, i)) & 255);
  function rot(x, k) { return (x >>> k) | (x << (32 - k)); }
  for (i = 0; i < bytes.length; i += 64) {
    var w = [];
    for (j = 0; j < 16; j++) w[j] = (bytes[i + j * 4] << 24) | (bytes[i + j * 4 + 1] << 16) | (bytes[i + j * 4 + 2] << 8) | bytes[i + j * 4 + 3];
    for (j = 16; j < 64; j++) {
      var s0 = rot(w[j - 15], 7) ^ rot(w[j - 15], 18) ^ (w[j - 15] >>> 3), s1 = rot(w[j - 2], 17) ^ rot(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
    }
    var v = H.slice();
    for (j = 0; j < 64; j++) {
      var S1 = rot(v[4], 6) ^ rot(v[4], 11) ^ rot(v[4], 25), ch = (v[4] & v[5]) ^ (~v[4] & v[6]);
      var t1 = (v[7] + S1 + ch + K[j] + w[j]) | 0;
      var S0 = rot(v[0], 2) ^ rot(v[0], 13) ^ rot(v[0], 22), maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
      v = [(t1 + S0 + maj) | 0, v[0], v[1], v[2], (v[3] + t1) | 0, v[4], v[5], v[6]];
    }
    for (j = 0; j < 8; j++) H[j] = (H[j] + v[j]) | 0;
  }
  var out = '';
  H.forEach(function (h) { for (var k = 24; k >= 0; k -= 8) out += String.fromCharCode((h >>> k) & 255); });
  return btoa(out);
}
