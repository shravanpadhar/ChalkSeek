import { checkIndex } from "../lib/check-index";

const problems = checkIndex("data/index");
if (problems.length === 0) {
  console.log("Index is good.");
} else {
  console.error(`${problems.length} problem(s):`);
  for (const p of problems.slice(0, 40)) console.error(`- ${p}`);
  process.exitCode = 1;
}
