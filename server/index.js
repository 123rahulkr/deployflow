const http = require("http");
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const session = require("express-session");
const passport = require("./config/passport");
const connectDB = require("./config/db");
const { Server } = require("socket.io");
const { Redis } = require("ioredis");
const rawBody = require("./middleware/rawBody");

dotenv.config();
connectDB();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

// webhook route registered BEFORE express.json()
// uses rawBody middleware to capture raw bytes for signature verification
app.use("/api/webhooks/github", rawBody, require("./routes/webhooks"));

// all other routes use express.json() normally
app.use(express.json());
app.use(
  session({
    secret: process.env.JWT_SECRET,
    resave: false,
    saveUninitialized: false,
  }),
);
app.use(passport.initialize());
app.use(passport.session());

app.use("/api/auth", require("./routes/auth"));
app.use("/api/projects", require("./routes/projects"));
app.use("/api/deployments", require("./routes/deployments"));
app.use("/api/github", require("./routes/github"));

// socket.io
io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on("join:deployment", (deploymentId) => {
    socket.join(`deploy:${deploymentId}`);
    console.log(`Socket ${socket.id} joined room deploy:${deploymentId}`);
  });

  socket.on("leave:deployment", (deploymentId) => {
    socket.leave(`deploy:${deploymentId}`);
  });

  socket.on("disconnect", () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// redis subscriber
const subscriber = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: process.env.REDIS_PORT || 6379,
  maxRetriesPerRequest: null,
});

subscriber.subscribe("deployment:logs", (err) => {
  if (err) console.error("Redis subscribe error:", err);
  else console.log("Subscribed to deployment:logs channel");
});

subscriber.on("message", (channel, message) => {
  if (channel === "deployment:logs") {
    try {
      const data = JSON.parse(message);
      io.to(`deploy:${data.deploymentId}`).emit("log", {
        ts: data.ts,
        message: data.message,
        level: data.level,
      });
      if (data.status) {
        io.to(`deploy:${data.deploymentId}`).emit("status", {
          status: data.status,
          deployedUrl: data.deployedUrl || null,
        });
      }
    } catch (err) {
      console.error("Failed to parse Redis message:", err.message);
    }
  }
});

app.get("/", (req, res) => {
  res.json({ message: "DeployFlow API running" });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
