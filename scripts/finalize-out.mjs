// next build 뒤 out/ 을 배포용으로 마무리한다.
// 서비스 워커 캐시 이름을 배포마다 바꿔, 이미 설치한 기기도 옛 캐시를 지우게 한다.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const fallback = () => {
  try {
    return `${execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim()}-${Date.now()}`;
  } catch {
    return String(Date.now());
  }
};
const id = process.env.BUILD_ID?.trim() || fallback();

const path = "out/sw.js";
const sw = readFileSync(path, "utf8").replaceAll("__BUILD_ID__", id);
if (!sw.includes(`const VERSION = "${id}"`)) throw new Error("sw.js 의 VERSION 을 바꾸지 못했습니다");
writeFileSync(path, sw);
// Next 가 만든 _next 폴더를 Jekyll 이 빼지 않도록 (gh-pages 브랜치로 올릴 때 필요)
writeFileSync("out/.nojekyll", "");
console.log(`out/sw.js VERSION = ${id}`);
