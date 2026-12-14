import http from 'node:http';
import { Stomp } from './stomp.js';
import { host, topic } from './config.js';
import { page, json } from './http.js';
const alerts = [];
const seen = new Set();
const listeners = new Set();
let status = 'conectando';
function update() {
  const data = 'data: ' + JSON.stringify({ alerts, status }) + '\n\n';
  for (const res of listeners) {
    if (!res.writableNeedDrain) {
      res.write(data);
    }
  }
}
async function connect() {
  try {
    const broker = await Stomp.connect({
      'client-id': process.env.MEDIATOR_ID || 'projeto-final-mediador',
    });
    broker.on('failure', () => {
      status = 'desconectado';
      update();
      setTimeout(connect, 3000);
    });
    await broker.subscribe(
      topic,
      async (frame) => {
        const alert = JSON.parse(frame.body);
        if (!seen.has(alert.id)) {
          seen.add(alert.id);
          alerts.unshift(alert);
          if (alerts.length > 200) {
            const old = alerts.pop();
            seen.delete(old.id);
          }
          update();
        }
        await broker.ack(frame);
      },
      true,
      { 'activemq.subscriptionName': 'alertas' },
    );
    status = 'conectado';
    update();
  } catch {
    status = 'aguardando broker';
    update();
    setTimeout(connect, 3000);
  }
}
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === '/' && req.method === 'GET') {
      return page(res, 'mediator');
    }
    if (req.url === '/events') {
      res.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      });
      listeners.add(res);
      update();
      req.on('close', () => listeners.delete(res));
      return;
    }
    json(res, 404, { error: 'Rota inexistente' });
  } catch (e) {
    json(res, 500, { error: e.message });
  }
});
setInterval(update, 15000).unref();
server.listen(Number(process.env.MEDIATOR_PORT || 5000), host, () =>
  console.log('Mediador em http://' + host + ':' + (process.env.MEDIATOR_PORT || 5000)),
);
void connect();
