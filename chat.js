// Recebe as conversas, monitora palavras como espião e envia alertas ao gateway por RPC.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { host, detect, keywords } from './config.js';
import { json, body, page } from './http.js';
import { upgrade } from './socket.js';
const peers = new Set();
const history = [];
const alerts = [];
let words = keywords('bomba, ataque, fraude');
let pending = 0;
let chain = Promise.resolve();
// Distribui o mesmo evento a todos os participantes conectados ao chat.
const broadcast = (data) => {
  for (const peer of peers) {
    peer.send(data);
  }
};
// Enfileira a chamada publishAlert no gateway e informa ao espião o resultado do envio.
function publish(alert) {
  if (pending >= 1000) {
    alert.status = 'falhou';
    alert.error = 'Fila RPC cheia.';
    broadcast({ type: 'alert', alert });
    return;
  }
  pending++;
  chain = chain.then(async () => {
    try {
      const response = await fetch(process.env.RPC_URL || 'http://127.0.0.1:4000/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: alert.id,
          method: 'publishAlert',
          params: alert,
        }),
        signal: AbortSignal.timeout(10000),
      });
      const rpc = await response.json();
      if (!response.ok || rpc.error) {
        throw Error(rpc.error?.message || 'Falha RPC');
      }
      alert.status = 'publicado';
    } catch (e) {
      alert.status = 'falhou';
      alert.error = e.message;
    } finally {
      pending--;
      broadcast({ type: 'alert', alert });
    }
  });
}
// Entrega o início, o chat e o espião e recebe alterações na lista de palavras.
const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/') {
      return page(res, 'home');
    }
    if (req.method === 'GET' && req.url === '/chat') {
      return page(res, 'chat');
    }
    if (req.method === 'GET' && req.url === '/spy') {
      return page(res, 'spy');
    }
    if (req.method === 'POST' && req.url === '/api/words') {
      words = keywords((await body(req)).words);
      broadcast({ type: 'config', words });
      return json(res, 200, { words });
    }
    json(res, 404, { error: 'Rota inexistente' });
  } catch (e) {
    json(res, 400, { error: e.message });
  }
});
// Aceita a conexão WebSocket do participante para manter a conversa aberta nos dois sentidos.
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/socket') {
    socket.destroy();
    return;
  }
  const name = (url.searchParams.get('name') || '').trim().slice(0, 40);
  if (!name) {
    socket.destroy();
    return;
  }
  const peer = upgrade(
    req,
    socket,
    head,
    // Valida cada mensagem, distribui a conversa e gera um alerta se encontrar palavras suspeitas.
    async (text) => {
      const input = JSON.parse(text);
      if (
        input.type !== 'message' ||
        typeof input.text !== 'string' ||
        !input.text.trim() ||
        input.text.length > 2000
      ) {
        throw Error('Use uma mensagem de 1 a 2.000 caracteres.');
      }
      const message = {
        id: randomUUID(),
        name,
        text: input.text.trim(),
        time: new Date().toISOString(),
      };
      history.push(message);
      if (history.length > 200) {
        history.shift();
      }
      broadcast({ type: 'message', message });
      const matches = detect(message.text, words);
      if (matches.length) {
        const alert = { ...message, matches, status: 'pendente' };
        alerts.push(alert);
        if (alerts.length > 200) {
          alerts.shift();
        }
        broadcast({ type: 'alert', alert });
        publish(alert);
      }
    },
    // Retira o participante da lista quando sua conexão termina.
    (p) => peers.delete(p),
  );
  if (peer) {
    peers.add(peer);
    peer.send({ type: 'initial', history, words, alerts });
  }
});
server.listen(Number(process.env.CHAT_PORT || 3000), host, () =>
  console.log('Chat/espião em http://' + host + ':' + (process.env.CHAT_PORT || 3000)),
);
