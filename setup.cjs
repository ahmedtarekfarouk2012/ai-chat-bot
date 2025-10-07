const { execSync } = require("child_process");

const commands = [
  "npm install express body-parser cors dotenv bcryptjs jsonwebtoken sqlite3 node-fetch",
  "node reset-db.cjs",
  "node index.cjs"
];



for (const cmd of commands) {
  console.log(`\n▶ Running: ${cmd}\n`);
  try {
    execSync(cmd, { stdio: "inherit" });
  } catch (err) {
    console.error(`❌ Error while running: ${cmd}`);
    process.exit(1);
  }
}
