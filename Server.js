const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// Armazenamento simples em memória (para testes rápidos)
const messages = { geral: [], jogos: [], apps: [] };
const mails = [];

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'FENIX OS Server' });
});

app.get('/mails/:email', (req, res) => {
  const email = decodeURIComponent(req.params.email).toLowerCase();
  const box = mails.filter(m => m.to_email === email || m.from_email === email);
  res.json(box);
});

app.post('/mails', (req, res) => {
  const { from_email, to_email, subject, body } = req.body || {};
  if (!from_email || !to_email || !subject || !body) {
    return res.status(400).json({ error: 'Campos obrigatórios faltando' });
  }
  const mail = {
    id: String(Date.now()),
    from_email: String(from_email).toLowerCase(),
    to_email: String(to_email).toLowerCase(),
    subject: String(subject),
    body: String(body),
    created_at: new Date().toISOString()
  };
  mails.unshift(mail);
  io.emit('mail:new', mail);
  res.status(201).json(mail);
});

io.on('connection', (socket) => {
  socket.on('chat:join', (room = 'geral') => {
    socket.join(room);
    socket.emit('chat:history', messages[room] || []);
  });

  socket.on('chat:send', ({ room = 'geral', user_name, message }) => {
    if (!message || !user_name) return;
    if (!messages[room]) messages[room] = [];
    const msg = {
      id: String(Date.now()),
      room,
      user_name: String(user_name),
      message: String(message),
      created_at: new Date().toISOString()
    };
    messages[room].push(msg);
    if (messages[room].length > 200) messages[room].shift();
    io.to(room).emit('chat:message', msg);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`FENIX Server rodando na porta ${PORT}`));
