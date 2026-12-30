const { Client } = require("pg");
const fs = require("node:fs");
async function setup() {
  if (!process.env.DATABASE_URL)
    throw Error("Set DATABASE_URL to the intended PostgreSQL database");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(fs.readFileSync(__dirname + "/schema.sql", "utf8"));
    console.log(
      (
        await client.query(
          "SELECT table_name FROM information_schema.tables WHERE table_schema='temple' ORDER BY table_name",
        )
      ).rows,
    );
  } finally {
    await client.end();
  }
}
setup();
