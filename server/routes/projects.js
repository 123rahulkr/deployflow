const express = require("express");
const router = express.Router();
const {
  getProjects,
  createProject,
  getProject,
  deleteProject,
  toggleAutoRedeploy,
} = require("../controllers/projectController");
const authMiddleware = require("../middleware/authMiddleware");

router.use(authMiddleware);

router.get("/", getProjects);
router.post("/", createProject);
router.get("/:id", getProject);
router.delete("/:id", deleteProject);
router.patch("/:id/auto-redeploy", toggleAutoRedeploy);

module.exports = router;
