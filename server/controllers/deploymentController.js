const Deployment = require("../models/Deployment");
const Project = require("../models/Project");
const deploymentQueue = require("../config/queue");

exports.getDeployments = async (req, res) => {
  try {
    const deployments = await Deployment.find({ user: req.user.id })
      .populate("project", "name repoUrl")
      .sort({ createdAt: -1 });
    res.json(deployments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getProjectDeployments = async (req, res) => {
  try {
    const deployments = await Deployment.find({
      project: req.params.projectId,
      user: req.user.id,
    }).sort({ createdAt: -1 });
    res.json(deployments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getDeployment = async (req, res) => {
  try {
    const deployment = await Deployment.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).populate("project", "name repoUrl");
    if (!deployment)
      return res.status(404).json({ message: "Deployment not found" });
    res.json(deployment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createDeployment = async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      user: req.user.id,
    });
    if (!project) return res.status(404).json({ message: "Project not found" });

    const deployment = await Deployment.create({
      project: project._id,
      user: req.user.id,
      status: "queued",
    });

    await deploymentQueue.add("build", {
      deploymentId: deployment._id.toString(),
      projectId: project._id.toString(),
      repoUrl: project.repoUrl,
      repoBranch: project.repoBranch,
      framework: project.framework,
    });

    res.status(201).json(deployment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.getDeploymentUrl = async (req, res) => {
  try {
    const deployment = await Deployment.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).select("status deployedUrl buildDuration commitHash commitMessage");

    if (!deployment)
      return res.status(404).json({ message: "Deployment not found" });

    res.json(deployment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
