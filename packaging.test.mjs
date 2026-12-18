import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("Docker runtime files are present and allowed in build context",()=>{
 const docker=readFileSync("Dockerfile","utf8");
 const allowed=new Set(readFileSync(".dockerignore","utf8").split(/\r?\n/).filter(x=>x.startsWith("!")).map(x=>x.slice(1)));
 for(const line of docker.split("\n").filter(x=>x.startsWith("COPY "))){
  for(const file of line.trim().split(/\s+/).slice(1,-1)){
   assert.ok(allowed.has(file),file+" missing from Docker allowlist");
   readFileSync(file);
  }
 }
});
