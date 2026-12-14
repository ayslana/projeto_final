// Inicia chat, gateway e mediador em processos separados quando executamos npm start.
import { fork } from 'node:child_process';
const children = ['gateway.js', 'mediator.js', 'chat.js'].map((file) =>
  fork(new URL(file, import.meta.url), [], { stdio: 'inherit' }),
);
let stopping = false;
// Encerra os três serviços juntos ao sair ou quando algum deles falha.
function stop(code = 0) {
  if (stopping) {
    return;
  }
  stopping = true;
  for (const child of children) {
    child.kill();
  }
  setTimeout(() => process.exit(code), 300).unref();
}
for (const child of children) {
  child.on('error', () => stop(1));
  child.on('exit', () => {
    if (!stopping) {
      stop(1);
    }
  });
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
