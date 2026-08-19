require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const { KafkaService } = require("./kafka");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});

const kafkaService = new KafkaService();
let kafkaAvailable = false;

const users = new Map();       // socketId -> username
const socketIds = new Map();   // username -> socketId

function broadcastUsers() {
  io.emit("users:list", Array.from(users.values()));
}

io.on("connection", (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on("user:join", (username) => {
    users.set(socket.id, username);
    socketIds.set(username, socket.id);
    broadcastUsers();
    console.log(`${username} joined the chat`);
  });

  socket.on("message:send", async (data) => {
    const username = users.get(socket.id) || "Anonymous";
    const message = {
      id: Date.now().toString(),
      type: "group",
      from: username,
      to: null,
      text: data.text,
      timestamp: new Date().toISOString(),
    };

    if (kafkaAvailable) {
      try {
        await kafkaService.sendMessage(message);
      } catch (err) {
        console.error("Kafka error, broadcasting directly:", err.message);
        io.emit("message:new", message);
      }
    } else {
      io.emit("message:new", message);
    }
  });

  socket.on("private:send", async (data) => {
    const from = users.get(socket.id) || "Anonymous";
    const toSocketId = socketIds.get(data.to);

    const message = {
      id: Date.now().toString(),
      type: "private",
      from,
      to: data.to,
      text: data.text,
      timestamp: new Date().toISOString(),
    };

    if (kafkaAvailable) {
      try {
        await kafkaService.sendMessage(message);
      } catch (err) {
        console.error("Kafka error, sending directly:", err.message);
        if (toSocketId) io.to(toSocketId).emit("private:new", message);
        socket.emit("private:new", message);
      }
    } else {
      if (toSocketId) io.to(toSocketId).emit("private:new", message);
      socket.emit("private:new", message);
    }
  });

  socket.on("disconnect", () => {
    const username = users.get(socket.id);
    if (username) {
      socketIds.delete(username);
      users.delete(socket.id);
      broadcastUsers();
      console.log(`${username} left the chat`);
    }
  });
});

async function startConsumer() {
  await kafkaService.startConsumer((message) => {
    if (message.type === "private") {
      const toSocketId = socketIds.get(message.to);
      const fromSocketId = socketIds.get(message.from);
      if (toSocketId) io.to(toSocketId).emit("private:new", message);
      if (fromSocketId) io.to(fromSocketId).emit("private:new", message);
    } else {
      io.emit("message:new", message);
    }
  });
}

async function bootstrap() {
  const PORT = process.env.PORT || 5000;

  try {
    await kafkaService.connect();
    kafkaAvailable = true;
    await startConsumer();
    console.log("Kafka connected - running with Kafka");
  } catch (err) {
    console.warn("Kafka not available - running without Kafka (fallback mode)");
  }

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

bootstrap();
