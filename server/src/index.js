require("dotenv").config();

const { serverPort } = require("./config/startup");
const port = serverPort(process.env);
const app = require("./app");

app
  .listen(port, () => {
    console.log(`Interview Buddy API listening on http://localhost:${port}`);
  })
  .on("error", (error) => {
    if (error.code !== "EADDRINUSE") throw error;
    console.error(
      `Port ${port} is busy. Stop the other API or update PORT and REACT_APP_API_BASE_URL.`,
    );
    process.exitCode = 1;
  });
