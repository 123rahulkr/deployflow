const { Worker } = require("bullmq");
const { Redis } = require("ioredis");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const buildJob = require("./buildJob");

dotenv.config();

const redisConnection = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: process.env.REDIS_PORT || 6379,
  maxRetriesPerRequest: null,
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("Worker: MongoDB connected"))
  .catch((err) => console.error("Worker: MongoDB error", err));

const worker = new Worker(
  "deployments",
  async (job) => {
    console.log(
      `Processing job ${job.id} — deployment ${job.data.deploymentId}`,
    );
    await buildJob(job.data);
  },
  {
    connection: redisConnection,
    concurrency: 2,
  },
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Job ${job.id} failed:`, err.message);
});

console.log("Worker running — waiting for jobs...");
