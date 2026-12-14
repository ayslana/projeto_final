import { readFile } from 'node:fs/promises';
export const json = (res, status, data) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(data));
};
export async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 32768) {
      throw Error('Requisição muito grande.');
    }
  }
  return JSON.parse(text);
}
export async function page(res, role) {
  const html = await readFile(new URL('index.html', import.meta.url), 'utf8');
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html.replace('__ROLE__', role));
}
