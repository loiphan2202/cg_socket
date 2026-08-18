import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import "./App.css";

const socket = io("http://localhost:5000");

export default function App() {
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [text, setText] = useState("");
  const [onlineUsers, setOnlineUsers] = useState([]);

  const [chatMode, setChatMode] = useState("group"); // "group" | "private"
  const [privateTarget, setPrivateTarget] = useState(null);

  const [groupMessages, setGroupMessages] = useState([]);
  const [privateMessages, setPrivateMessages] = useState({});

  const messagesEndRef = useRef(null);

  useEffect(() => {
    socket.on("users:list", (users) => {
      setOnlineUsers(users);
    });

    socket.on("message:new", (message) => {
      setGroupMessages((prev) => [...prev, message]);
    });

    socket.on("private:new", (message) => {
      const key =
        message.from === username ? message.to : message.from;
      setPrivateMessages((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), message],
      }));
    });

    return () => {
      socket.off("users:list");
      socket.off("message:new");
      socket.off("private:new");
    };
  }, [username]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [groupMessages, privateMessages, chatMode, privateTarget]);

  const handleJoin = (e) => {
    e.preventDefault();
    if (username.trim()) {
      socket.emit("user:join", username.trim());
      setJoined(true);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim()) return;

    if (chatMode === "group") {
      socket.emit("message:send", { text: text.trim() });
    } else {
      socket.emit("private:send", { to: privateTarget, text: text.trim() });
    }
    setText("");
  };

  const openPrivateChat = (user) => {
    setPrivateTarget(user);
    setChatMode("private");
  };

  const openGroupChat = () => {
    setChatMode("group");
    setPrivateTarget(null);
  };

  const currentMessages =
    chatMode === "group"
      ? groupMessages
      : privateMessages[privateTarget] || [];

  if (!joined) {
    return (
      <div className="join-container">
        <form onSubmit={handleJoin} className="join-form">
          <h1>Join Chat</h1>
          <p className="subtitle">Powered by Socket.IO + Kafka</p>
          <input
            type="text"
            placeholder="Enter your name..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
          />
          <button type="submit">Join</button>
        </form>
      </div>
    );
  }

  return (
    <div className="chat-container">
      <div className="sidebar">
        <div
          className={`sidebar-item group-btn ${
            chatMode === "group" ? "active" : ""
          }`}
          onClick={openGroupChat}
        >
          # Group Chat
        </div>
        <h3>Online ({onlineUsers.length})</h3>
        <ul>
          {onlineUsers
            .filter((u) => u !== username)
            .map((user, i) => (
              <li
                key={i}
                className={
                  chatMode === "private" && privateTarget === user ? "active" : ""
                }
                onClick={() => openPrivateChat(user)}
              >
                {user}
                {privateMessages[user]?.length > 0 && (
                  <span className="badge">{privateMessages[user].length}</span>
                )}
              </li>
            ))}
        </ul>
      </div>

      <div className="chat-main">
        <div className="chat-header">
          <h2>
            {chatMode === "group"
              ? "# Group Chat"
              : `Chat with ${privateTarget}`}
          </h2>
          <span className="kafka-badge">Kafka Powered</span>
        </div>

        <div className="messages">
          {currentMessages.length === 0 && (
            <div className="empty-chat">
              No messages yet. Start the conversation!
            </div>
          )}
          {currentMessages.map((msg, i) => (
            <div
              key={i}
              className={`message ${msg.from === username ? "own" : ""}`}
            >
              <div className="message-header">
                <strong>{msg.from}</strong>
                <span className="time">
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p>{msg.text}</p>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSend} className="send-form">
          <input
            type="text"
            placeholder={
              chatMode === "group"
                ? "Type a message to group..."
                : `Message ${privateTarget}...`
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit">Send</button>
        </form>
      </div>
    </div>
  );
}
