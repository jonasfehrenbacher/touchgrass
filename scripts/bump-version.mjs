import { accessSync, constants, readFileSync, writeFileSync } from "node:fs";

const [version, ...extraArgs] = process.argv.slice(2);
if (!/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(version) || extraArgs.length) {
  console.error("Usage: npm run version:bump -- X.Y.Z");
  process.exit(1);
}

const updates = new Map();
for (const file of ["package.json", "package-lock.json", "src-tauri/tauri.conf.json"]) {
  const source = readFileSync(file, "utf8");
  const metadata = JSON.parse(source);
  metadata.version = version;
  if (file === "package-lock.json") {
    metadata.packages[""].version = version;
  }
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  updates.set(file, (JSON.stringify(metadata, null, 2) + "\n").replaceAll("\n", newline));
}

// Match the app package so dependency versions in Cargo.lock stay intact.
const cargoVersionFields = {
  "src-tauri/Cargo.toml": /^(\[package\]\r?\nname = "touchgrass"\r?\nversion = )"[^"\r\n]+"/m,
  "src-tauri/Cargo.lock": /^(\[\[package\]\]\r?\nname = "touchgrass"\r?\nversion = )"[^"\r\n]+"/m,
};
for (const [file, versionField] of Object.entries(cargoVersionFields)) {
  const source = readFileSync(file, "utf8");
  if (!versionField.test(source)) {
    throw new Error(`Could not find the touchgrass package version in ${file}.`);
  }
  updates.set(file, source.replace(versionField, `$1"${version}"`));
}

// Prepare and check all five files before writing the version bump.
for (const file of updates.keys()) {
  accessSync(file, constants.W_OK);
}
for (const [file, contents] of updates) {
  writeFileSync(file, contents);
}
console.log(`Set release metadata to ${version}.`);
