const express = require("express");
const router = express.Router();
const {
  getDeployments,
  getProjectDeployments,
  getDeployment,
  createDeployment,
  getDeploymentUrl,
} = require("../controllers/deploymentController");
const authMiddleware = require("../middleware/authMiddleware");

router.use(authMiddleware);

router.get("/", getDeployments);
router.get("/project/:projectId", getProjectDeployments);
router.get("/:id", getDeployment);
router.get("/:id/url", getDeploymentUrl);
router.post("/project/:projectId/deploy", createDeployment);

module.exports = router;
