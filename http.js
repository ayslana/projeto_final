// Reúne a leitura de pedidos e o envio de respostas HTTP usados pelos três servidores.
import { readFile } from 'node:fs/promises';
// Responde ao pedido com um código de status e os dados em JSON.
export const json = (res, status, data) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(data));
};
// Lê o corpo do pedido e converte o JSON em objeto, respeitando o limite de tamanho.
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
// Entrega a página de cada papel com as portas usadas nos links entre os serviços.
export async function page(res, role) {
  const html = await readFile(new URL('index.html', import.meta.url), 'utf8');
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(
    html
      .replace('__ROLE__', role)
      .replace('__CHAT_PORT__', String(Number(process.env.CHAT_PORT || 3000)))
      .replace('__MEDIATOR_PORT__', String(Number(process.env.MEDIATOR_PORT || 5000))),
  );
}
