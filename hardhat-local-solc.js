import { createRequire } from "module";
import { subtask, task } from "hardhat/config.js";
import { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } from "hardhat/builtin-tasks/task-names.js";

const require = createRequire(import.meta.url);

/**
 * Offline solc resolution.
 *
 * Hardhat's default behaviour is to download a native `solc` binary from
 * https://binaries.soliditylang.org on the first compile. That host is not
 * always reachable (air-gapped CI, restricted egress), which aborts the whole
 * compile with HH502 "Couldn't download compiler version list".
 *
 * `solc` is already a devDependency of this project, so we hand Hardhat the
 * solc-js build that ships in node_modules. It is the same release as the
 * binary Hardhat would fetch (0.8.24+commit.e11b9ed9), so for identical
 * compiler settings it produces identical ABI and bytecode.
 *
 * Set HARDHAT_FORCE_SOLC_DOWNLOAD=1 to bypass this and use the downloader.
 */

// Captured at override time so the escape hatch can still call the real
// downloader. `task()` returns the definition and does not require the builtin
// task to be registered yet.
let parentAction;
try {
  parentAction = task(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).action;
} catch {
  parentAction = undefined;
}

subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(
  async (taskArguments, hre, runSuper) => {
    const useDownloader = () => {
      if (typeof parentAction === "function") {
        return parentAction(taskArguments, hre, runSuper);
      }
      throw new Error(
        "[hardhat-local-solc] local solc is unusable and Hardhat's built-in " +
          "downloader could not be reached. Install `solc` (npm i -D solc) or " +
          "remove this file from the hardhat.config.js imports."
      );
    };

    if (process.env.HARDHAT_FORCE_SOLC_DOWNLOAD) {
      return useDownloader();
    }

    let solcJsPath;
    let localVersion;
    try {
      solcJsPath = require.resolve("solc/soljson.js");
      localVersion = require("solc/package.json").version;
    } catch {
      return useDownloader();
    }

    const wanted = taskArguments.solcVersion;
    if (localVersion !== wanted) {
      console.warn(
        `[hardhat-local-solc] local solc is ${localVersion} but the project ` +
          `asks for ${wanted}; using the downloader instead.`
      );
      return useDownloader();
    }

    // SolcBuild shape: { version, longVersion, compilerPath, isSolcJs }.
    // `longVersion` is written into artifacts/build-info/*.json as
    // `solcLongVersion`, which the Hardhat Network provider parses to build its
    // stack-trace database - omitting it fails every test with
    // "Failed to parse build info: missing field `solcLongVersion`".
    // solc.semver() returns the exact release string, e.g.
    // "0.8.24+commit.e11b9ed9.Emscripten.clang".
    const longVersion = require("solc").semver();

    return {
      version: localVersion,
      longVersion,
      compilerPath: solcJsPath,
      isSolcJs: true,
    };
  }
);
