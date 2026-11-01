import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CIRCUIT_FILES, reservedCircuitSlugs } from '../../live-circuit/circuit/web-assets.mjs';

const source = new URL('../../live-circuit/circuit/', import.meta.url);
const publicPages = new Set(['/', '/index.html', '/circuit/home', '/circuit/login', '/get-started']);

export async function prepare(destination) {
  // A fresh context prevents stale assets or checkout files entering the image.
  await mkdir(path.dirname(destination), { recursive: true });
  await mkdir(destination);
  const files = new Map();
  const routes = [];
  for (const [route, [file, type]] of CIRCUIT_FILES) {
    if (!/^\/[a-zA-Z0-9./_-]*$/.test(route) || !/^(assets\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file))
      throw new Error('Invalid frontend asset: ' + route);
    const guard = type.startsWith('text/html') && !publicPages.has(route);
    if (files.has(file) && files.get(file) !== guard) throw new Error('Inconsistent page access: ' + file);
    files.set(file, guard);
    routes.push(`    ~^${route.replaceAll('.', '[.]')}$ /${file};`);
  }
  for (const [file, guard] of files) {
    const output = path.join(destination, 'public', file);
    await mkdir(path.dirname(output), { recursive: true });
    const input = new URL(file, source);
    if (guard) {
      const html = await readFile(input, 'utf8');
      await writeFile(output, html.replace('</head>', '<script type="module" src="/circuit/session-guard.js"></script></head>'));
    } else await copyFile(input, output);
  }
  for (const slug of reservedCircuitSlugs) {
    if (!CIRCUIT_FILES.has('/circuit/' + slug)) routes.push(`    ~^/circuit/${slug.replaceAll('.', '[.]')}$ "";`);
  }
  await writeFile(path.join(destination, 'default.conf'), `map $uri $frontend_asset {
    default "";
${routes.join('\n')}
    ~^/circuit/[a-z][a-z0-9-]*$ /page.html;
}
map $frontend_asset $website_policy {
    default "";
    ~^/(home|login|get-started|operator|enrollment)\\.html$ "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
}
server {
    listen 8080;
    server_name _;
    absolute_redirect off;
    root /srv/frontend;
    charset utf-8;
    types { text/html html; text/javascript js mjs; text/css css; image/png png; image/webp webp; }
    add_header X-Content-Type-Options nosniff always;
    add_header Cache-Control no-store always;
    add_header Referrer-Policy same-origin always;
    add_header Content-Security-Policy $website_policy always;
    location = /circuit { return 302 /circuit/explorer$is_args$args; }
    location = /circuit/ { return 302 /circuit/explorer$is_args$args; }
    location / {
        if ($request_method !~ ^(GET|HEAD)$) { return 405; }
        if ($frontend_asset = "") { return 404; }
        try_files $frontend_asset =404;
    }
}
`);
  await copyFile(new URL('./Dockerfile', import.meta.url), path.join(destination, 'Dockerfile'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (!process.argv[2]) throw new Error('Expected a fresh image context directory');
  await prepare(path.resolve(process.argv[2]));
}
