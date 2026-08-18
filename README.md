# Chat App - Socket.IO + Kafka

Tin nhắn real-time sử dụng Node.js, React, Socket.IO và Apache Kafka.

## Architecture

```
React Client  <-->  Socket.IO  <-->  Node.js Server  <-->  Kafka Broker
                                        |
                                   (Producer/Consumer)
```

## Start

### 1. Khởi động Kafka

```bash
docker-compose up -d
```

### 2. Khởi động Server

```bash
cd server
npm install
npm run dev
```

Server chạy ở http://localhost:5000

### 3. Khởi động Client

```bash
cd client
npm install
npm run dev
```

Client chạy ở http://localhost:3000

## How it works

1. User mở http://localhost:3000, nhập tên để vào chat
2. Khi gửi tin nhắn, Socket.IO gửi tin nhắn đến Server
3. Server dùng Kafka **Producer** để push tin nhắn vào topic `chat-messages`
4. Server dùng Kafka **Consumer** để đọc tin nhắn từ topic
5. Tin nhắn được broadcast đến tất cả clients qua Socket.IO

## Tech Stack

- **Frontend**: React 18 + Vite + Socket.IO Client
- **Backend**: Node.js + Express + Socket.IO + KafkaJS
- **Message Broker**: Apache Kafka (Confluent)
