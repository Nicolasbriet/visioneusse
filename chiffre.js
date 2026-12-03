// Déchiffrement des dossiers Piment (inverse exact de data/Dossier.kt).
// Format du fragment : "1" + base64url( sel[16] | iv[12] | AES-256-GCM( zlib(JSON) ) ).
(function (g) {
  const ITERATIONS = 150000;

  function normaliser(code) {
    return code.trim().toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '');
  }

  function depuisBase64url(t) {
    t = t.replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    const bin = atob(t);
    const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }

  async function dechiffrer(fragment, code) {
    if (!fragment || fragment[0] !== '1') throw new Error('format');
    const b = depuisBase64url(fragment.slice(1));
    const sel = b.slice(0, 16), iv = b.slice(16, 28), chiffre = b.slice(28);
    const s = g.crypto.subtle;
    const base = await s.importKey('raw', new TextEncoder().encode(normaliser(code)), 'PBKDF2', false, ['deriveKey']);
    const cle = await s.deriveKey(
      { name: 'PBKDF2', salt: sel, iterations: ITERATIONS, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
    );
    const z = await s.decrypt({ name: 'AES-GCM', iv }, cle, chiffre); // lève une erreur si le code est faux
    const flux = new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'));
    return JSON.parse(await new Response(flux).text());
  }

  g.PimentDossier = { dechiffrer, normaliser };
})(globalThis);
