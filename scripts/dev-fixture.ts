/** Runs the site on made-up test data, so the interface can be checked before the real index exists. */
import { spawn } from "node:child_process";
import { writeFixture } from "../tests/fixtures/make";

const dir = await writeFixture();
spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, CHALKSEEK_DATA_DIR: dir },
}).on("exit", (code) => process.exit(code ?? 0));
