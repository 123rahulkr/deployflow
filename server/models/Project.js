const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    repoUrl: { type: String, required: true },
    repoBranch: { type: String, default: "main" },
    deployedUrl: { type: String, default: null },
    framework: { type: String, default: "react" },
    autoRedeploy: { type: Boolean, default: true },
    webhookId: { type: Number, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Project", projectSchema);
