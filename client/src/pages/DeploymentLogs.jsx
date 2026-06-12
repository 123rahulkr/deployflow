import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { useDeploymentSocket } from "../hooks/useDeploymentSocket";
import api from "../api";

const levelColor = {
  info: "#9ca3af",
  warn: "#facc15",
  error: "#f87171",
  success: "#4ade80",
};

export default function DeploymentLogs() {
  const { deploymentId } = useParams();
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState("queued");
  const [deployedUrl, setDeployedUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef(null);

  // load existing logs from mongodb on page open
  useEffect(() => {
    const fetchDeployment = async () => {
      try {
        const res = await api.get(`/deployments/${deploymentId}`);
        setLogs(res.data.buildLogs || []);
        setStatus(res.data.status);
        setDeployedUrl(res.data.deployedUrl);
      } catch (err) {
        console.error("Failed to fetch deployment:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDeployment();
  }, [deploymentId]);

  // live log updates via socket
  useDeploymentSocket(
    deploymentId,
    (logEntry) => {
      setLogs((prev) => [...prev, logEntry]);
    },
    (statusUpdate) => {
      setStatus(statusUpdate.status);
      if (statusUpdate.deployedUrl) setDeployedUrl(statusUpdate.deployedUrl);
    },
  );

  // auto scroll to bottom on new log
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const formatTime = (ts) => {
    return new Date(ts).toTimeString().slice(0, 8);
  };

  if (loading)
    return <p style={{ padding: "20px", fontSize: "14px" }}>Loading...</p>;

  return (
    <div style={{ padding: "20px", maxWidth: "860px", margin: "0 auto" }}>
      <div style={{ marginBottom: "16px" }}>
        <h2
          style={{ fontSize: "16px", fontWeight: "500", marginBottom: "4px" }}
        >
          Deployment Logs
        </h2>
        <p style={{ fontSize: "13px", color: "#6b7280" }}>{deploymentId}</p>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "16px",
          padding: "10px 14px",
          border: "1px solid #e5e7eb",
          borderRadius: "4px",
          background: "#fff",
          fontSize: "13px",
        }}
      >
        <span style={{ color: "#6b7280" }}>Status:</span>
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "3px",
            fontSize: "12px",
            background:
              status === "ready"
                ? "#f0fdf4"
                : status === "failed"
                  ? "#fef2f2"
                  : status === "building"
                    ? "#fffbeb"
                    : "#f9fafb",
            color:
              status === "ready"
                ? "#15803d"
                : status === "failed"
                  ? "#991b1b"
                  : status === "building"
                    ? "#92400e"
                    : "#6b7280",
            border: `1px solid ${status === "ready" ? "#bbf7d0" : status === "failed" ? "#fecaca" : status === "building" ? "#fde68a" : "#e5e7eb"}`,
          }}
        >
          {status}
        </span>

        {deployedUrl && (
          <a
            href={deployedUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              marginLeft: "auto",
              fontSize: "12px",
              color: "#2563eb",
            }}
          >
            view live site
          </a>
        )}
      </div>

      <div
        style={{
          background: "#111",
          borderRadius: "4px",
          padding: "14px",
          fontFamily: "monospace",
          fontSize: "12.5px",
          lineHeight: "1.8",
          maxHeight: "480px",
          overflowY: "auto",
        }}
      >
        {logs.length === 0 && (
          <span style={{ color: "#4b5563" }}>
            Waiting for build to start...
          </span>
        )}

        {logs.map((log, i) => (
          <div key={i} style={{ display: "flex", gap: "12px" }}>
            <span style={{ color: "#4b5563", flexShrink: 0 }}>
              {formatTime(log.ts)}
            </span>
            <span style={{ color: levelColor[log.level] || "#9ca3af" }}>
              {log.message}
            </span>
          </div>
        ))}

        {(status === "building" || status === "queued") && (
          <div style={{ display: "flex", gap: "12px", marginTop: "2px" }}>
            <span style={{ color: "#4b5563" }}>
              {new Date().toTimeString().slice(0, 8)}
            </span>
            <span style={{ color: "#4ade80" }}>
              <span
                style={{
                  display: "inline-block",
                  width: "7px",
                  height: "13px",
                  background: "#4ade80",
                  verticalAlign: "-2px",
                  animation: "blink 1s step-end infinite",
                }}
              />
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
      `}</style>
    </div>
  );
}
