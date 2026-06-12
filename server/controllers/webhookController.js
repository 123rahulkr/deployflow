const crypto = require("crypto");
const Project = require("../models/Project");
const Deployment = require("../models/Deployment");
const deploymentQueue = require("../config/queue");

const verifySignature = (rawBody, signature) => {
  if (!signature) return false;

  const expected = `sha256=${crypto
    .createHmac("sha256", process.env.WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex")}`;

  // use timingSafeEqual to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signature),
    );
  } catch {
    return false;
  }
};

exports.handleGithubWebhook = async (req, res) => {
  const signature = req.headers["x-hub-signature-256"];
  const event = req.headers["x-github-event"];

  // step 1 — verify signature
  if (!verifySignature(req.rawBody, signature)) {
    console.warn("Webhook signature verification failed");
    return res.status(401).json({ message: "Invalid signature" });
  }

  // step 2 — only handle push events
  if (event !== "push") {
    return res.status(200).json({ message: `Event ${event} ignored` });
  }

  let payload;
  try {
    payload = JSON.parse(req.rawBody);
  } catch {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }

  const repoFullName = payload.repository?.full_name;
  const pushedBranch = payload.ref?.replace("refs/heads/", "");
  const commitHash = payload.after?.slice(0, 7);
  const commitMessage = payload.head_commit?.message || null;

  if (!repoFullName || !pushedBranch) {
    return res.status(400).json({ message: "Missing repo or branch info" });
  }

  // step 3 — find the project that matches this repo and branch
  const repoUrl = `https://github.com/${repoFullName}`;
  const project = await Project.findOne({
    repoUrl,
    repoBranch: pushedBranch,
    autoRedeploy: true,
  });

  if (!project) {
    return res
      .status(200)
      .json({ message: "No matching project found for this push" });
  }

  console.log(
    `Webhook received for ${repoFullName} branch ${pushedBranch} — triggering redeploy`,
  );

  // step 4 — create deployment and queue the build
  const deployment = await Deployment.create({
    project: project._id,
    user: project.user,
    status: "queued",
    commitHash,
    commitMessage,
  });

  await deploymentQueue.add("build", {
    deploymentId: deployment._id.toString(),
    projectId: project._id.toString(),
    repoUrl: project.repoUrl,
    repoBranch: project.repoBranch,
    framework: project.framework,
  });

  console.log(
    `Deployment ${deployment._id} queued for project ${project.name}`,
  );

  res.status(200).json({
    message: "Deployment triggered",
    deploymentId: deployment._id,
  });
};
