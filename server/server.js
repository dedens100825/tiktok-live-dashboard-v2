require('dotenv').config();

const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const apiRoutes = require('./routes/api');
const attachSocketHandlers = require('./sockets/socketHandler');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/api', apiRoutes);

attachSocketHandlers(io);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🔴 TikTok Live Dashboard jalan di port ${PORT}`);
});

// Jangan sampai promise rejection yang tidak ditangani mematikan server
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
