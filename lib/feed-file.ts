import { readFile } from "node:fs/promises";
import type { FeedSource } from "./api";

/** 빌드 때 로컬 파일(scripts/build-feed.ts 결과)을 읽는다. 서버 쪽(page.tsx)에서만 쓴다 */
export function fileSource(path: string): FeedSource {
  return {
    name: "remote",
    async load() {
      return JSON.parse(await readFile(path, "utf8"));
    },
  };
}
