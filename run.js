#!/usr/bin/env node
/**
 * AeroTwin AI v2 — Unified Process Runner & Daemon Orchestrator
 * Automatically spawns BOTH:
 *   1. Python Real-Time Physics & Digital Twin Streamer (streamer/main.py)
 *   2. Next.js Aerospace Mission Control HUD (web)
 * Handles auto-detection, prefixed logging, and clean multi-process teardown.
 */

const { spawn, execSync } = require("child_process")
const path = require("path")
const fs = require("fs")

const isDev = process.argv.includes("--dev")
const rootDir = __dirname
const webDir = path.join(rootDir, "web")

console.log("\x1b[1m\x1b[36m%s\x1b[0m", "================================================================================")
console.log("\x1b[1m\x1b[36m%s\x1b[0m", "       AEROTWIN AI v2 — UNIFIED DUAL LAUNCHER (WEB + PYTHON STREAMER)")
console.log("\x1b[1m\x1b[36m%s\x1b[0m", "================================================================================")
console.log(`Mode: \x1b[1m${isDev ? "DEVELOPMENT (Hot-Reload)" : "PRODUCTION (Optimized)"}\x1b[0m\n`)

// 1. Detect Python Executable (prefer system python with installed supabase)
function getPythonCommand() {
  const standardCommands = ["python", "py", "python3"]
  for (const cmd of standardCommands) {
    try {
      execSync(`${cmd} --version`, { stdio: "ignore" })
      return cmd
    } catch (_) {}
  }

  const venvPython = path.join(rootDir, "env", "Scripts", "python.exe")
  if (fs.existsSync(venvPython)) {
    return venvPython
  }
  return "python"
}

const pythonCmd = getPythonCommand()
console.log(`\x1b[32m[Launcher]\x1b[0m Using Python executable: \x1b[1m${pythonCmd}\x1b[0m`)

const forceBuild = process.argv.includes("--build")

// 2. Ensure Web App Build Exists if running production
if (!isDev) {
  const nextBuildDir = path.join(webDir, ".next")
  if (forceBuild || !fs.existsSync(nextBuildDir)) {
    console.log(`\x1b[33m[Launcher]\x1b[0m ${forceBuild ? "Forced rebuild requested." : "Production build missing."} Compiling Next.js...`)
    try {
      execSync("node node_modules/next/dist/bin/next build", { cwd: webDir, stdio: "inherit" })
    } catch (e) {
      console.error(`\x1b[31m[Launcher] Build failed!\x1b[0m`, e.message)
      process.exit(1)
    }
  }
}

// 3. Child process tracking for graceful shutdown
const children = []
let isShuttingDown = false

function cleanup() {
  if (isShuttingDown) return
  isShuttingDown = true
  console.log(`\n\x1b[33m[Launcher] Shutting down AeroTwin processes...\x1b[0m`)
  children.forEach((child) => {
    try {
      if (process.platform === "win32" && child.pid) {
        execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" })
      } else if (child.kill) {
        child.kill("SIGTERM")
      }
    } catch (_) {}
  })
  process.exit(0)
}

process.on("SIGINT", cleanup)
process.on("SIGTERM", cleanup)

// 4. Launch Python Streamer
console.log(`\x1b[32m[Launcher]\x1b[0m Starting Python Telemetry Streamer (2.0 Hz)...`)
const streamerProcess = spawn(pythonCmd, ["-u", "streamer/main.py"], {
  cwd: rootDir,
  shell: false,
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, PYTHONUNBUFFERED: "1" },
})
children.push(streamerProcess)

streamerProcess.stdout.on("data", (chunk) => {
  const lines = chunk.toString().split(/\r?\n/)
  lines.forEach((line) => {
    if (line.trim()) {
      console.log(`\x1b[32m[Streamer]\x1b[0m ${line}`)
    }
  })
})

streamerProcess.stderr.on("data", (chunk) => {
  const lines = chunk.toString().split(/\r?\n/)
  lines.forEach((line) => {
    if (line.trim()) {
      console.log(`\x1b[33m[Streamer:err]\x1b[0m ${line}`)
    }
  })
})

streamerProcess.on("close", (code) => {
  if (!isShuttingDown) {
    console.log(`\x1b[31m[Streamer]\x1b[0m Process exited with code ${code}`)
  }
})

// 5. Launch Next.js Server
console.log(`\x1b[36m[Launcher]\x1b[0m Starting Next.js Web Application...`)
const nextArgs = ["node_modules/next/dist/bin/next", isDev ? "dev" : "start", "-p", "3000"]

const webProcess = spawn("node", nextArgs, {
  cwd: webDir,
  shell: false,
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, PORT: "3000" },
})
children.push(webProcess)

webProcess.stdout.on("data", (chunk) => {
  const lines = chunk.toString().split(/\r?\n/)
  lines.forEach((line) => {
    if (line.trim()) {
      console.log(`\x1b[36m[Web:3000]\x1b[0m ${line}`)
    }
  })
})

webProcess.stderr.on("data", (chunk) => {
  const lines = chunk.toString().split(/\r?\n/)
  lines.forEach((line) => {
    if (line.trim()) {
      console.log(`\x1b[35m[Web:err]\x1b[0m ${line}`)
    }
  })
})

webProcess.on("close", (code) => {
  if (!isShuttingDown) {
    console.log(`\x1b[31m[Web]\x1b[0m Process exited with code ${code}`)
  }
})

console.log(`\x1b[1m\x1b[32m[Launcher] Both services running in parallel!\x1b[0m`)
console.log(`\x1b[1mOpen: \x1b[4mhttp://localhost:3000\x1b[0m (Press Ctrl+C to stop both)\n`)
