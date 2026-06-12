const passport = require("passport");
const GitHubStrategy = require("passport-github2").Strategy;
const User = require("../models/User");

passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL,
      scope: ["user:email", "repo"],
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let user = await User.findOne({ githubId: profile.id });

        if (user) {
          user.githubAccessToken = accessToken;
          await user.save();
          return done(null, user);
        }

        const email =
          profile.emails?.[0]?.value || `${profile.username}@github.com`;

        user = await User.create({
          name: profile.displayName || profile.username,
          email,
          password: "github_oauth_no_password",
          githubId: profile.id,
          githubUsername: profile.username,
          githubAccessToken: accessToken,
        });

        done(null, user);
      } catch (err) {
        done(err, null);
      }
    },
  ),
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  const user = await User.findById(id);
  done(null, user);
});

module.exports = passport;
