module.exports = {
  apps: [
    {
      name: "page-and-pine",
      cwd: "/var/www/page-and-pine",
      script: "dist/index.js",
      node_args: "--env-file=.env",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "400M",
      time: true,
      env_production: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};
