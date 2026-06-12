const { Queue } = require("bullmq");
const redisConnection = require("./redis");

const deploymentQueue = new Queue("deployments", {
  connection: redisConnection,
});

module.exports = deploymentQueue;
