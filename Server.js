const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'DELETE'] }
});

// Armazenamento em memória
const messages = { geral: [], jogos: [], apps: [] };
const mails = [];
const storeApps = [];

// Rota de saúde (mostra OK no navegador)
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'FENIX OS Server' });
});

// ================= FÊNIX MAIL (/mails) =================
app.get('/mails', (req, res) => {
  const email = String(req.query.email || '').toLowerCase().trim();
  if (!email) return res.json(mails);
  const filtered = mails.filter(
    m => m.to_email === email || m.from_email === email
  );
  res.json(filtered);
});

app.post('/mails', (req, res) => {
  const { from_email, to_email, subject, body } = req.body || {};
  if (!from_email || !to_email || !subject) {
    return res.status(400).json({ error: 'Campos obrigatórios faltando' });
  }
  const mail = {
    id: 'mail-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    from_email: String(from_email).toLowerCase().trim(),
    to_email: String(to_email).toLowerCase().trim(),
    subject: String(subject),
    body: String(body || ''),
    created_at: new Date().toISOString()
  };
  mails.unshift(mail);
  io.emit('mail:new', mail);
  res.status(201).json(mail);
});

// ================= FÊNIX STORE (/apps) =================
app.get('/apps', (req, res) => {
  res.json(storeApps);
});

app.post('/apps', (req, res) => {
  const { id, name, icon, category, desc, code, author } = req.body || {};
  if (!name || !code) {
    return res.status(400).json({ error: 'Nome e código são obrigatórios' });
  }
  const appItem = {
    id: id || ('app-' + Date.now()),
    name: String(name),
    icon: String(icon || '📦'),
    category: String(category || 'App'),
    desc: String(desc || ''),
    code: String(code),
    author: String(author || 'Usuário'),
    created_at: new Date().toISOString()
  };
  storeApps.unshift(appItem);
  io.emit('app:new', appItem);
  res.status(201).json(appItem);
});

app.delete('/apps/:id', (req, res) => {
  const idx = storeApps.findIndex(a => a.id === req.params.id);
  if (idx !== -1) storeApps.splice(idx, 1);
  io.emit('app:delete', req.params.id);
  res.json({ ok: true });
});

// ================= FÊNIX CHAT (SOCKET.IO) =================
io.on('connection', (socket) => {
  socket.on('chat:join', (room) => {
    const r = room || 'geral';
    socket.join(r);
    if (!messages[r]) messages[r] = [];
    socket.emit('chat:history', messages[r]);
  });

  socket.on('chat:send', (payload) => {
    const r = payload?.room || 'geral';
    if (!messages[r]) messages[r] = [];
    const msg = {
      id: 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      room: r,
      user_name: String(payload?.user_name || 'Usuário'),
      message: String(payload?.message || ''),
      created_at: new Date().toISOString()
    };
    if (!msg.message.trim()) return;
    messages[r].push(msg);
    if (messages[r].length > 200) messages[r].shift();
    io.to(r).emit('chat:new', msg);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`FENIX OS Server rodando na porta ${PORT}`);
});
