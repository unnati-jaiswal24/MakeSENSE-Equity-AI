const { spawn } = require('node:child_process')
const path = require('node:path')

const workflowDirectory = path.resolve(__dirname, '../../langgraph')
const workflowScript = path.join(workflowDirectory, 'cli.py')
const timeoutMs = process.env.MAKESENSE_AI_DRAFT === '1' ? 60_000 : 8_000
const maxOutputBytes = 1024 * 1024

module.exports = function runResearchWorkflow(input) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.PYTHON_BIN || 'python3', [workflowScript], {
      cwd: workflowDirectory,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    })
    let stdout = ''
    let stderrReceived = false
    let settled = false
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      finish(new Error('Research workflow timed out'))
    }, timeoutMs)

    function finish(error, result) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(result)
    }

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      stdout += chunk
      if (Buffer.byteLength(stdout) > maxOutputBytes) {
        child.kill('SIGKILL')
        finish(new Error('Research workflow output exceeded limit'))
      }
    })
    child.stderr.on('data', () => { stderrReceived = true })
    child.once('error', () => finish(new Error('Research workflow is unavailable')))
    child.once('close', code => {
      if (settled) return
      try {
        const result = JSON.parse(stdout)
        if (code !== 0 && result.status !== 'error') {
          return finish(new Error('Research workflow failed'))
        }
        finish(null, result)
      } catch {
        // Keep details in server logs; return a generic message to callers.
        if (stderrReceived) console.error('Research workflow returned invalid output')
        finish(new Error('Research workflow returned an invalid response'))
      }
    })
    child.stdin.end(JSON.stringify(input))
  })
}
