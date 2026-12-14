// Carrega o .env e reúne as configurações e as regras de palavras usadas pelos serviços.
import { readFileSync } from 'node:fs';
try {
  for (const line of readFileSync(new URL('.env', import.meta.url), 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2];
    }
  }
} catch (e) {
  if (e.code !== 'ENOENT') {
    throw e;
  }
}
export const topic = '/topic/CHAT.SUSPEITAS';
export const host = process.env.HOST || '127.0.0.1';
// Devolve as palavras suspeitas encontradas no texto, ignorando caixa e mantendo acentos.
export function detect(text, words) {
  const tokens = new Set(
    text
      .normalize('NFKC')
      .toLocaleLowerCase('pt-BR')
      .match(/[\p{L}\p{M}\p{N}_]+/gu) || [],
  );
  return words.filter((w) => tokens.has(w));
}
// Valida a lista separada por vírgulas e prepara as palavras para o monitoramento.
export function keywords(input) {
  if (typeof input !== 'string') {
    throw Error('Informe palavras separadas por vírgula.');
  }
  const words = [
    ...new Set(
      input
        .split(',')
        .map((w) => w.trim().normalize('NFKC').toLocaleLowerCase('pt-BR'))
        .filter(Boolean),
    ),
  ];
  if (
    !words.length ||
    words.length > 50 ||
    words.some((w) => w.length > 80 || !/^[\p{L}\p{M}\p{N}_]+$/u.test(w))
  ) {
    throw Error('Use de 1 a 50 palavras inteiras, separadas por vírgula.');
  }
  return words;
}
