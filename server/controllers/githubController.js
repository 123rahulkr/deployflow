const axios = require("axios");
const User = require("../models/User");

exports.getRepos = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user.githubAccessToken) {
      return res.status(400).json({ message: "GitHub not connected" });
    }

    const response = await axios.get("https://api.github.com/user/repos", {
      headers: {
        Authorization: `Bearer ${user.githubAccessToken}`,
        Accept: "application/vnd.github+json",
      },
      params: {
        sort: "updated",
        per_page: 50,
      },
    });

    const repos = response.data.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      url: repo.html_url,
      cloneUrl: repo.clone_url,
      defaultBranch: repo.default_branch,
      private: repo.private,
      updatedAt: repo.updated_at,
    }));

    res.json(repos);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
