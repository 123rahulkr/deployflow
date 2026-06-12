import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:5000";

export const useDeploymentSocket = (deploymentId, onLog, onStatus) => {
  const socketRef = useRef(null);

  useEffect(() => {
    if (!deploymentId) return;

    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join:deployment", deploymentId);
    });

    socket.on("log", (data) => {
      if (onLog) onLog(data);
    });

    socket.on("status", (data) => {
      if (onStatus) onStatus(data);
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connection error:", err.message);
    });

    return () => {
      socket.emit("leave:deployment", deploymentId);
      socket.disconnect();
    };
  }, [deploymentId]);

  return socketRef;
};
