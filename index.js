const express = require('express');
const https = require('https');
const http = require('http');

const app = express();
const PORT = process.env.PORT || 3099;
const SECRET = process.env.PROXY_SECRET || 'troque-por-uma-chave-forte';

app.use(express.text({ type: ['text/xml', 'application/xml', '*/*'], limit: '4mb' }));

app.post('/', (req, res) => {
  if (req.headers['x-proxy-secret'] !== SECRET)
    return res.status(401).json({ error: 'Não autorizado' });

  const { url, soapAction } = req.query;
  if (!url) return res.status(400).json({ error: 'url obrigatorio' });

  const soapBody = typeof req.body === 'string' ? req.body : '';
  const target = new URL(decodeURIComponent(url));
  const lib = target.protocol === 'https:' ? https : http;

  const options = {
    hostname: target.hostname,
    port: target.port || (target.protocol === 'https:' ? 443 : 80),
    path: target.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': soapAction ? decodeURIComponent(soapAction) : '',
      'Content-Length': Buffer.byteLength(soapBody, 'utf8'),
    },
    rejectUnauthorized: false,
  };

  const proxyReq = lib.request(options, (proxyRes) => {
    let data = '';
    proxyRes.setEncoding('utf8');
    proxyRes.on('data', chunk => { data += chunk; });
    proxyRes.on('end', () => res.status(proxyRes.statusCode).type('text/xml').send(data));
  });

  proxyReq.on('error', e => res.status(500).json({ error: e.message }));
  proxyReq.write(soapBody, 'utf8');
  proxyReq.end();
});

app.get('/health', (_req, res) => res.json({ ok: true }));
app.listen(PORT, () => console.log('Proxy rodando na porta ' + PORT));
