const express = require("express");
const router = express.Router();
const passport = require("passport");
const jwt = require("jsonwebtoken");
const authMiddleware = require("../middleware/authMiddleware");
const githubController = require("../controllers/githubController");

router.get("/auth", passport.authenticate("github"));

router.get(
  "/auth/callback",
  passport.authenticate("github", {
    session: false,
    failureRedirect: "/login",
  }),
  (req, res) => {
    const token = jwt.sign({ id: req.user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
    console.log("Generated token:", token);
    console.log(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
  },
);

router.get("/repos", authMiddleware, githubController.getRepos);

module.exports = router;
