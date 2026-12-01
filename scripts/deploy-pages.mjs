// out/ 을 gh-pages 브랜치에 올려 GitHub Pages 로 배포한다. 사용: npm run deploy
// gh 토큰에 workflow 권한이 없어도 되도록 Actions 대신 브랜치에 바로 올린다.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts });
const read = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8" }).trim();

const remote = read("git", ["remote", "get-url", "origin"]);
const repo = basename(remote, ".git");
const commit = read("git", ["rev-parse", "--short", "HEAD"]);
const dirty = read("git", ["status", "--porcelain"]);
if (dirty) console.warn("주의: 커밋하지 않은 변경이 있습니다. 배포본에는 지금 작업 폴더가 들어갑니다.");

run("npm", ["test"]);
run("npm", ["run", "build"], { env: { ...process.env, BASE_PATH: `/${repo}` } });

// Next 가 만든 _next 폴더를 Jekyll 이 빼지 않도록
writeFileSync("out/.nojekyll", "");
// 서비스 워커 캐시 이름을 배포마다 바꾼다
const sw = readFileSync("out/sw.js", "utf8").replaceAll("__BUILD_ID__", commit);
if (!sw.includes(`const VERSION = "${commit}"`)) throw new Error("sw.js 의 VERSION 을 바꾸지 못했습니다");
writeFileSync("out/sw.js", sw);

const tmp = mkdtempSync(join(tmpdir(), "ref-pages-"));
try {
  cpSync("out", tmp, { recursive: true });
  const name = read("git", ["config", "user.name"]);
  const email = read("git", ["config", "user.email"]);
  run("git", ["-C", tmp, "init", "-q", "-b", "gh-pages"]);
  run("git", ["-C", tmp, "add", "-A"]);
  run("git", ["-C", tmp, "-c", `user.name=${name}`, "-c", `user.email=${email}`, "commit", "-q", "-m", `deploy ${commit}`]);
  run("git", ["-C", tmp, "push", "-q", "--force", remote, "gh-pages"]);
  console.log(`배포함: ${commit} → gh-pages (https://${remote.match(/github\.com[:/]([^/]+)/)?.[1]}.github.io/${repo}/)`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
