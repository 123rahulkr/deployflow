const Project = require("../models/Project");
const User = require("../models/User");
const axios = require("axios");

const registerGithubWebhook = async (repoUrl, accessToken) => {
  try {
    // extract owner and repo name from url
    // https://github.com/owner/repo → owner/repo
    const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/);
    if (!match) throw new Error("Invalid GitHub repo URL");

    const owner = match[1];
    const repo = match[2];

    const response = await axios.post(
      `https://api.github.com/repos/${owner}/${repo}/hooks`,
      {
        name: "web",
        active: true,
        events: ["push"],
        config: {
          url: `${process.env.PUBLIC_URL}/api/webhooks/github`,
          content_type: "json",
          secret: process.env.WEBHOOK_SECRET,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
        },
      },
    );

    return response.data.id;
  } catch (err) {
    console.error(
      "Failed to register webhook:",
      err.response?.data?.message || err.message,
    );
    return null;
  }
};

exports.getProjects = async (req, res) => {
  try {
    const projects = await Project.find({ user: req.user.id }).sort({
      createdAt: -1,
    });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createProject = async (req, res) => {
  const { name, repoUrl, repoBranch, framework } = req.body;
  try {
    const user = await User.findById(req.user.id);

    // create the project first
    const project = await Project.create({
      user: req.user.id,
      name,
      repoUrl,
      repoBranch: repoBranch || "main",
      framework: framework || "react",
      autoRedeploy: true,
    });

    // register webhook if user has github connected
    if (user.githubAccessToken) {
      const webhookId = await registerGithubWebhook(
        repoUrl,
        user.githubAccessToken,
      );
      if (webhookId) {
        await Project.findByIdAndUpdate(project._id, { webhookId });
        console.log(
          `Webhook ${webhookId} registered for project ${project.name}`,
        );
      }
    }

    res.status(201).json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getProject = async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      user: req.user.id,
    });
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteProject = async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json({ message: "Project deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.toggleAutoRedeploy = async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      user: req.user.id,
    });
    if (!project) return res.status(404).json({ message: "Project not found" });

    project.autoRedeploy = !project.autoRedeploy;
    await project.save();

    res.json({ autoRedeploy: project.autoRedeploy });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
