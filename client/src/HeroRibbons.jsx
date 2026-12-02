import { useEffect, useRef } from 'react'
import { FRAG, VERT } from './heroRibbonShader'

const duration = 4200

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  gl.deleteShader(shader)
  return null
}

function setup(gl) {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERT)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  const program = gl.createProgram()
  const buffer = gl.createBuffer()

  const dispose = () => {
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
  }

  if (!vertex || !fragment || !program || !buffer) {
    dispose()
    return null
  }
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose()
    return null
  }

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'a_position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  return {
    resolution: gl.getUniformLocation(program, 'u_resolution'),
    time: gl.getUniformLocation(program, 'u_time'),
    dispose,
  }
}

export default function HeroRibbons() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      powerPreference: 'low-power',
    })
    if (!gl) return
    const shader = setup(gl)
    if (!shader) return

    let frame
    let elapsed = 0
    let previous = 0
    let available = true

    function draw() {
      const width = Math.min(960, Math.round(canvas.clientWidth))
      const height = Math.round(canvas.clientHeight * width / Math.max(canvas.clientWidth, 1))
      if (!available || !width || !height) return
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)
      gl.uniform2f(shader.resolution, width, height)
      gl.uniform1f(shader.time, 0.45 + elapsed / 1000 * 0.36)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      canvas.dataset.ready = 'true'
    }

    function tick(now) {
      if (previous) elapsed = Math.min(duration, elapsed + now - previous)
      previous = now
      draw()
      if (elapsed < duration) frame = requestAnimationFrame(tick)
    }

    function stop() {
      cancelAnimationFrame(frame)
      previous = 0
    }

    function syncMotion() {
      stop()
      if (available && !motion.matches && !document.hidden && elapsed < duration) {
        frame = requestAnimationFrame(tick)
      }
    }

    function contextLost() {
      available = false
      stop()
      delete canvas.dataset.ready
    }

    const resize = new ResizeObserver(draw)
    resize.observe(canvas)
    motion.addEventListener('change', syncMotion)
    document.addEventListener('visibilitychange', syncMotion)
    canvas.addEventListener('webglcontextlost', contextLost)
    syncMotion()

    return () => {
      stop()
      delete canvas.dataset.ready
      resize.disconnect()
      motion.removeEventListener('change', syncMotion)
      document.removeEventListener('visibilitychange', syncMotion)
      canvas.removeEventListener('webglcontextlost', contextLost)
      shader.dispose()
    }
  }, [])

  return (
    <div className="hero-ribbons" aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="hero-ribbons-fallback" />
    </div>
  )
}
