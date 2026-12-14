import { createHash } from 'node:crypto';
// Transporte WebSocket RFC 6455, frames de texto UTF-8 e mensagens até 16 KiB.
export function frame(text, opcode = 1) {
  const data = Buffer.from(text);
  let header;
  if (data.length < 126) {
    header = Buffer.from([0x80 | opcode, data.length]);
  } else {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(data.length, 2);
  }
  return Buffer.concat([header, data]);
}
export class Decoder {
  buffer = Buffer.alloc(0);
  fragments = [];
  size = 0;
  push(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const result = [];
    while (this.buffer.length >= 2) {
      const b = this.buffer;
      const fin = !!(b[0] & 128);
      const op = b[0] & 15;
      if (b[0] & 112 || !(b[1] & 128)) {
        throw Error('Frame WebSocket inválido.');
      }
      let n = b[1] & 127;
      let offset = 2;
      if (n === 127) {
        throw Error('Mensagem muito grande.');
      }
      if (n === 126) {
        if (b.length < 4) {
          break;
        }
        n = b.readUInt16BE(2);
        offset = 4;
      }
      if (n > 16384) {
        throw Error('Mensagem muito grande.');
      }
      if (b.length < offset + 4 + n) {
        break;
      }
      const mask = b.subarray(offset, offset + 4);
      offset += 4;
      const payload = Buffer.from(b.subarray(offset, offset + n));
      for (let i = 0; i < n; i++) {
        payload[i] ^= mask[i % 4];
      }
      this.buffer = b.subarray(offset + n);
      if (op >= 8) {
        if (!fin || n > 125 || ![8, 9, 10].includes(op)) {
          throw Error('Controle inválido.');
        }
        result.push({ op, data: payload });
        continue;
      }
      if (op === 1) {
        if (this.fragments.length) {
          throw Error('Fragmentação inválida.');
        }
      } else if (op !== 0 || !this.fragments.length) {
        throw Error('Apenas mensagens de texto são aceitas.');
      }
      this.fragments.push(payload);
      this.size += n;
      if (this.size > 16384) {
        throw Error('Mensagem muito grande.');
      }
      if (fin) {
        const data = new TextDecoder('utf-8', { fatal: true }).decode(
          Buffer.concat(this.fragments),
        );
        this.fragments = [];
        this.size = 0;
        result.push({ op: 1, data });
      }
    }
    return result;
  }
}
export function upgrade(req, socket, head, onText, onClose) {
  if (req.headers['sec-websocket-version'] !== '13' || !req.headers['sec-websocket-key']) {
    socket.destroy();
    return null;
  }
  const accept = createHash('sha1')
    .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
      accept +
      '\r\n\r\n',
  );
  const decoder = new Decoder();
  const peer = {
    send(data) {
      if (socket.writableLength > 1024 * 1024) {
        socket.destroy();
        return;
      }
      socket.write(frame(JSON.stringify(data)));
    },
    close() {
      socket.end(frame('', 8));
    },
  };
  const receive = (chunk) => {
    try {
      for (const m of decoder.push(chunk)) {
        if (m.op === 8) {
          peer.close();
        } else if (m.op === 9) {
          socket.write(frame(m.data, 10));
        } else if (m.op === 1) {
          Promise.resolve(onText(m.data, peer)).catch((e) =>
            peer.send({ type: 'error', message: e.message }),
          );
        }
      }
    } catch {
      socket.destroy();
    }
  };
  socket.on('data', receive);
  socket.on('error', () => {});
  socket.on('close', () => onClose(peer));
  if (head.length) {
    receive(head);
  }
  return peer;
}
