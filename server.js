const net = require('net');
const fs = require('fs');
const path = require('path');

const HOST = '127.0.0.1';
const PORT = process.env.PORT || 8080;
const DOC_ROOT = path.join(__dirname, 'htdocs');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon'
};

function buildResponse(status, headers = {}, body = null) {
  let response = `HTTP/1.1 ${status}\r\n`;

  for (const key in headers) {
    response += `${key}: ${headers[key]}\r\n`;
  }

  response += `\r\n`;

  if (body) {
    return Buffer.concat([Buffer.from(response), body]);
  }

  return Buffer.from(response);
}

const server = net.createServer(socket => {
  socket.on('data', data => {
    const request = data.toString();
    const [requestLine] = request.split('\r\n');
    const [method, url] = requestLine.split(' ');

    const keepAlive = request.includes('Connection: keep-alive');

    if (method !== 'GET') {
      socket.write(buildResponse('405 Method Not Allowed', {
        'Connection': 'close'
      }));
      socket.end();
      return;
    }

    let safePath = url.split('?')[0];

    if (safePath === '/') safePath = '/index.html';

    safePath = safePath.replace(/^\/+/, '');
    const filePath = path.join(DOC_ROOT, safePath);

    if (!filePath.startsWith(DOC_ROOT)) {
      socket.write(buildResponse('403 Forbidden'));
      socket.end();
      return;
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        const notFoundPath = path.join(DOC_ROOT, '404.html');

        if (fs.existsSync(notFoundPath)) {
          const body = fs.readFileSync(notFoundPath);
          socket.write(buildResponse('404 Not Found', {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Length': body.length
          }, body));
        } else {
          socket.write(buildResponse('404 Not Found'));
        }

        socket.end();
        return;
      }

      const ext = path.extname(filePath);
      const mime = MIME_TYPES[ext] || 'application/octet-stream';

      socket.write(buildResponse('200 OK', {
        'Content-Type': mime,
        'Content-Length': content.length,
        'Connection': keepAlive ? 'keep-alive' : 'close'
      }, content));

      if (!keepAlive) socket.end();
    });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`🚀 Server running at http://${HOST}:${PORT}`);
});
