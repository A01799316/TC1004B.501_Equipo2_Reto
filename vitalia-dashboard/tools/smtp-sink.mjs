#!/usr/bin/env node
/* ==========================================================================
   Vitalia · servidor SMTP LOCAL de pruebas ("sumidero")
   --------------------------------------------------------------------------
   Recibe correos por SMTP y los guarda como archivos .eml. NUNCA los reenvía a internet,
   así que sirve para probar PHPMailer y el servicio de notificaciones sin credenciales
   ni correos reales.

     node tools/smtp-sink.mjs                 escucha en 127.0.0.1:2525, guarda en notifier/outbox/sink/
     node tools/smtp-sink.mjs --port=2526 --dir=./correos
     node tools/smtp-sink.mjs --fail=2        rechaza los primeros 2 mensajes (para probar reintentos)

   En notifier/config.php:  'smtp' => ['host' => '127.0.0.1', 'port' => 2525, 'encryption' => '', 'username' => '', ...]
   No usa cifrado (STARTTLS) ni valida usuarios: es solo para desarrollo local.
   ========================================================================== */
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v === undefined ? true : v]; }));
const PORT = Number(args.port || 2525);
const DIR = path.resolve(args.dir || path.join(ROOT, 'notifier', 'outbox', 'sink'));
let failuresLeft = Number(args.fail || 0);
let count = 0;
fs.mkdirSync(DIR, { recursive: true });

const server = net.createServer((socket) => {
  socket.setEncoding('utf8');
  let buffer = '';
  let mode = 'cmd';       // 'cmd' | 'data' | 'auth-user' | 'auth-pass'
  let data = '';
  let from = '';
  const rcpt = [];
  const send = (line) => socket.write(line + '\r\n');
  send('220 vitalia-sink ESMTP listo (solo pruebas locales)');

  socket.on('data', (chunk) => {
    buffer += chunk;
    for (;;) {
      if (mode === 'data') {
        const end = buffer.indexOf('\r\n.\r\n');
        if (end === -1) { return; }
        data = buffer.slice(0, end);
        buffer = buffer.slice(end + 5);
        mode = 'cmd';
        if (failuresLeft > 0) {
          failuresLeft--;
          console.log(`✗ rechazado a propósito (--fail): quedan ${failuresLeft}`);
          send('451 4.3.0 Error temporal simulado por vitalia-sink');
        } else {
          count++;
          const file = path.join(DIR, `${new Date().toISOString().replace(/[:.]/g, '-')}_${count}.eml`);
          fs.writeFileSync(file, data.replace(/^\.\./gm, '.'));
          const subject = (data.match(/^Subject:\s*(.*(?:\r\n[ \t].*)*)/im) || [, ''])[1].replace(/\r\n[ \t]/g, '');
          console.log(`✓ #${count} de ${from} para ${rcpt.join(', ')}  →  ${path.relative(ROOT, file)}\n    Asunto (codificado): ${subject}`);
          send('250 2.0.0 Mensaje guardado');
        }
        rcpt.length = 0;
        continue;
      }
      const nl = buffer.indexOf('\r\n');
      if (nl === -1) { return; }
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 2);
      const upper = line.toUpperCase();

      if (mode === 'auth-user') { mode = 'auth-pass'; send('334 UGFzc3dvcmQ6'); continue; }
      if (mode === 'auth-pass') { mode = 'cmd'; send('235 2.7.0 Autenticación aceptada (el sumidero no valida)'); continue; }

      if (upper.startsWith('EHLO') || upper.startsWith('HELO')) { socket.write('250-vitalia-sink\r\n250-AUTH LOGIN PLAIN\r\n250 8BITMIME\r\n'); }
      else if (upper.startsWith('AUTH PLAIN')) { send('235 2.7.0 Autenticación aceptada (el sumidero no valida)'); }
      else if (upper.startsWith('AUTH LOGIN')) { mode = 'auth-user'; send('334 VXNlcm5hbWU6'); }
      else if (upper.startsWith('MAIL FROM')) { from = (line.match(/<([^>]*)>/) || [, ''])[1]; send('250 2.1.0 OK'); }
      else if (upper.startsWith('RCPT TO')) { rcpt.push((line.match(/<([^>]*)>/) || [, ''])[1]); send('250 2.1.5 OK'); }
      else if (upper === 'DATA') { mode = 'data'; send('354 Termina con <CRLF>.<CRLF>'); }
      else if (upper === 'RSET') { rcpt.length = 0; send('250 2.0.0 OK'); }
      else if (upper === 'NOOP') { send('250 2.0.0 OK'); }
      else if (upper === 'QUIT') { send('221 2.0.0 Adiós'); socket.end(); return; }
      else { send('502 5.5.2 Comando no soportado por el sumidero'); }
    }
  });
  socket.on('error', () => {});
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Vitalia SMTP sink escuchando en 127.0.0.1:${PORT}`);
  console.log(`Los correos se guardan en: ${path.relative(ROOT, DIR)}`);
  if (failuresLeft) { console.log(`Rechazará los primeros ${failuresLeft} mensajes para probar reintentos.`); }
  console.log('Ctrl+C para detener.');
});
