const mongoose = require("mongoose");

const deploymentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["queued", "building", "ready", "failed"],
      default: "queued",
    },
    commitHash: { type: String, default: null },
    commitMessage: { type: String, default: null },
    deployedUrl: { type: String, default: null },
    buildLogs: [
      {
        ts: Date,
        message: String,
        level: {
          type: String,
          enum: ["info", "warn", "error", "success"],
          default: "info",
        },
      },
    ],
    buildDuration: { type: Number, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Deployment", deploymentSchema);
