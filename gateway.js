// Faz a ponte entre a chamada JSON-RPC do chat e a publicação de alertas no ActiveMQ.
import http from 'node:http';
import { Stomp } from './stomp.js';
import { host, topic } from './config.js';
import { body, json } from './http.js';
let broker;
// Reaproveita a conexão com o broker ou abre outra quando necessário.
async function connection() {
  if (!broker || broker.closed) {
    broker = await Stomp.connect();
  }
  return broker;
}
// Valida publishAlert, publica no tópico e responde ao chat após a confirmação do broker.
const server = http.createServer(async (req, res) => {
  let id = null;
  try {
    if (req.method !== 'POST' || req.url !== '/rpc') {
      return json(res, 404, { error: 'Rota inexistente' });
    }
    const rpc = await body(req);
    id = rpc.id ?? null;
    if (rpc.jsonrpc !== '2.0' || rpc.method !== 'publishAlert') {
      return json(res, 400, {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: 'Método RPC inválido' },
      });
    }
    const alert = rpc.params;
    if (
      !alert ||
      typeof alert.id !== 'string' ||
      typeof alert.text !== 'string' ||
      alert.text.length > 2000 ||
      !Array.isArray(alert.matches) ||
      !alert.matches.length
    ) {
      throw Error('Alerta inválido');
    }
    const client = await connection();
    await client.command(
      'SEND',
      { destination: topic, 'content-type': 'application/json;charset=utf-8', persistent: 'true' },
      JSON.stringify(alert),
    );
    json(res, 200, { jsonrpc: '2.0', id, result: { published: true, topic } });
  } catch (e) {
    json(res, 503, { jsonrpc: '2.0', id, error: { code: -32000, message: e.message } });
  }
});
server.listen(Number(process.env.RPC_PORT || 4000), host, () =>
  console.log('Gateway JSON-RPC na porta ' + (process.env.RPC_PORT || 4000)),
);
