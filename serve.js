// A static server with no dependencies, because browsers do not load modules from file:// addresses.
import {createReadStream, existsSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT ?? 8092);
const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript'};

createServer((request, response) => {
    const {pathname} = new URL(request.url, 'http://localhost');
    const file = normalize(join(root, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !existsSync(file) || !statSync(file).isFile()) {
        response.writeHead(404).end('Not found');
        return;
    }
    response.writeHead(200, {'Content-Type': `${types[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`});
    createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
