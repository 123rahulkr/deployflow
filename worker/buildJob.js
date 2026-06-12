const { exec } = require("child_process");
const { promisify } = require("util");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const simpleGit = require("simple-git");
const { Redis } = require("ioredis");
const uploadToS3 = require("./s3Upload");

const execAsync = promisify(exec);

// separate redis publisher connection
const publisher = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: process.env.REDIS_PORT || 6379,
  maxRetriesPerRequest: null,
});

const Deployment = mongoose.model(
  "Deployment",
  new mongoose.Schema(
    {
      project: mongoose.Schema.Types.ObjectId,
      user: mongoose.Schema.Types.ObjectId,
      status: String,
      commitHash: String,
      commitMessage: String,
      deployedUrl: String,
      buildLogs: [{ ts: Date, message: String, level: String }],
      buildDuration: Number,
    },
    { timestamps: true },
  ),
);

const Project = mongoose.model(
  "Project",
  new mongoose.Schema(
    {
      user: mongoose.Schema.Types.ObjectId,
      name: String,
      repoUrl: String,
      repoBranch: String,
      framework: String,
      deployedUrl: String,
    },
    { timestamps: true },
  ),
);

const addLog = async (deploymentId, message, level = "info") => {
  const ts = new Date();
  const entry = { ts, message, level };

  // save to mongodb
  await Deployment.findByIdAndUpdate(deploymentId, {
    $push: { buildLogs: entry },
  });

  // publish to redis so socket.io server can forward to browser
  await publisher.publish(
    "deployment:logs",
    JSON.stringify({
      deploymentId,
      ts,
      message,
      level,
    }),
  );

  console.log(`[${level.toUpperCase()}] ${message}`);
  return entry;
};

const emitStatus = async (deploymentId, status, deployedUrl = null) => {
  await publisher.publish(
    "deployment:logs",
    JSON.stringify({
      deploymentId,
      status,
      deployedUrl,
      ts: new Date(),
      message: `Status changed to ${status}`,
      level: "info",
    }),
  );
};

const buildJob = async (data) => {
  const { deploymentId, projectId, repoUrl, repoBranch } = data;
  const buildDir = path.join(
    process.env.BUILD_DIR || "/tmp/deployflow-builds",
    deploymentId,
  );
  const startTime = Date.now();

  try {
    await Deployment.findByIdAndUpdate(deploymentId, { status: "building" });
    await emitStatus(deploymentId, "building");
    await addLog(deploymentId, `Starting deployment ${deploymentId}`);

    // step 1 — clone
    await addLog(deploymentId, `Cloning ${repoUrl} branch ${repoBranch}`);
    fs.mkdirSync(buildDir, { recursive: true });
    const git = simpleGit();
    await git.clone(repoUrl, buildDir, [
      "--branch",
      repoBranch,
      "--depth",
      "1",
    ]);
    await addLog(deploymentId, "Repository cloned successfully", "success");

    const repoGit = simpleGit(buildDir);
    const log = await repoGit.log({ maxCount: 1 });
    const commitHash = log.latest?.hash?.slice(0, 7) || null;
    const commitMessage = log.latest?.message || null;
    await Deployment.findByIdAndUpdate(deploymentId, {
      commitHash,
      commitMessage,
    });
    await addLog(deploymentId, `Commit: ${commitHash} — ${commitMessage}`);

    // step 2 — docker build
    await addLog(
      deploymentId,
      "Pulling node:20-alpine and starting build container",
    );
    await addLog(deploymentId, "Running npm install && npm run build");

    const dockerCmd = `docker run --rm \
      -v "${buildDir}:/app" \
      -w /app \
      node:20-alpine \
      sh -c "npm install && npm run build"`;

    const { stdout, stderr } = await execAsync(dockerCmd, { timeout: 300000 });
    if (stdout) await addLog(deploymentId, stdout.trim());
    if (stderr) await addLog(deploymentId, stderr.trim(), "warn");
    await addLog(deploymentId, "Docker build completed", "success");

    // step 3 — find output
    const possibleOutputDirs = ["dist", "build", "out", ".next"];
    let outputDir = null;

    for (const dir of possibleOutputDirs) {
      if (fs.existsSync(path.join(buildDir, dir))) {
        outputDir = path.join(buildDir, dir);
        await addLog(deploymentId, `Build output found at ./${dir}`);
        break;
      }
    }

    if (!outputDir) {
      throw new Error(
        "No build output folder found. Expected dist/, build/, or out/",
      );
    }

    // step 4 — upload to s3
    await addLog(
      deploymentId,
      `Uploading to S3 bucket: ${process.env.S3_BUCKET_NAME}`,
    );
    const { websiteUrl, fileCount } = await uploadToS3(outputDir, deploymentId);
    await addLog(deploymentId, `Uploaded ${fileCount} files to S3`, "success");

    // step 5 — mark ready
    const buildDuration = Math.floor((Date.now() - startTime) / 1000);

    await Deployment.findByIdAndUpdate(deploymentId, {
      status: "ready",
      deployedUrl: websiteUrl,
      buildDuration,
    });

    await Project.findByIdAndUpdate(projectId, { deployedUrl: websiteUrl });

    await addLog(
      deploymentId,
      `Build completed in ${buildDuration}s`,
      "success",
    );
    await addLog(deploymentId, `Live at: ${websiteUrl}`, "success");
    await emitStatus(deploymentId, "ready", websiteUrl);

    // step 6 — cleanup
    fs.rmSync(buildDir, { recursive: true, force: true });
    await addLog(deploymentId, "Local build files cleaned up");
  } catch (err) {
    await addLog(deploymentId, `Build failed: ${err.message}`, "error");
    await Deployment.findByIdAndUpdate(deploymentId, { status: "failed" });
    await emitStatus(deploymentId, "failed");

    try {
      fs.rmSync(buildDir, { recursive: true, force: true });
    } catch (_) {}

    throw err;
  }
};

module.exports = buildJob;
