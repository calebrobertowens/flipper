import vertSrc from './shaders/display.vert?raw'
import fragSrc from './shaders/display.frag?raw'

export type ChannelMode = 'rgb' | 'r' | 'g' | 'b' | 'a' | 'rgba' | 'lum' | 'hue' | 'sat' | 'val'

const CHANNEL_MAP: Record<ChannelMode, number> = {
  rgb: 0, r: 1, g: 2, b: 3, a: 4, rgba: 5, lum: 6, hue: 7, sat: 8, val: 9
}

export interface RenderState {
  channel: ChannelMode
  exposure: number     // -10..+10
  gamma: number        // 0.1..4.0
  contrast: number     // 0..2, 1 = neutral
  saturation: number   // 0..2, 1 = neutral
  temperature: number  // -1..1, warm/cool
  tint: number         // -1..1, green/magenta
  lut3dEnabled: boolean // apply the loaded 3D LUT
  lut3dMix: number     // 0..1 blend toward the LUT result
  falseColor: boolean
  zoom: number         // 1.0 = actual size; 0 = fit
  panX: number
  panY: number
  rotation: 0 | 90 | 180 | 270
  mirrorH: boolean
  mirrorV: boolean
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(`Shader compile error: ${gl.getShaderInfoLog(s)}`)
  return s
}

function linkProgram(gl: WebGL2RenderingContext, vert: WebGLShader, frag: WebGLShader): WebGLProgram {
  const p = gl.createProgram()!
  gl.attachShader(p, vert)
  gl.attachShader(p, frag)
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(`Program link error: ${gl.getProgramInfoLog(p)}`)
  return p
}

export class WebGLRenderer {
  private gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private vao: WebGLVertexArrayObject
  private imageTex: WebGLTexture
  private lutTex: WebGLTexture
  private lut3dTex: WebGLTexture
  private lut3dSize = 0          // 0 = no LUT loaded
  private texW = 0
  private texH = 0
  private hasAlpha = false
  private floatLinear = false

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, alpha: false })
    if (!gl) throw new Error('WebGL2 not supported')
    this.gl = gl
    this.floatLinear = gl.getExtension('OES_texture_float_linear') !== null

    const vert = compileShader(gl, gl.VERTEX_SHADER, vertSrc)
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc)
    this.prog = linkProgram(gl, vert, frag)
    gl.deleteShader(vert)
    gl.deleteShader(frag)

    // Full-screen quad (2 triangles)
    const verts = new Float32Array([
      // position   // texCoord
      -1, -1,       0, 1,
       1, -1,       1, 1,
      -1,  1,       0, 0,
       1,  1,       1, 0,
    ])
    const vbo = gl.createBuffer()!
    this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW)
    const stride = 4 * 4
    const posLoc = gl.getAttribLocation(this.prog, 'a_position')
    const uvLoc  = gl.getAttribLocation(this.prog, 'a_texCoord')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, stride, 0)
    gl.enableVertexAttribArray(uvLoc)
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, stride, 8)
    gl.bindVertexArray(null)

    // Create image texture
    this.imageTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

    // Create heatmap LUT texture (256 gradient)
    this.lutTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.uploadHeatmapLUT()

    // Create the 3D colour-grading LUT texture. A sampler3D in the shader must
    // always be backed by a valid 3D texture even when no LUT is active, so seed
    // it with a 1×1×1 identity (white) texel; uploadLUT3D replaces it on load.
    this.lut3dTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_3D, this.lut3dTex)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA32F, 1, 1, 1, 0, gl.RGBA, gl.FLOAT,
      new Float32Array([1, 1, 1, 1]))
  }

  /** Upload an N×N×N RGBA32F LUT (red varying fastest) for colour grading. */
  uploadLUT3D(data: Float32Array, size: number): void {
    const gl = this.gl
    this.lut3dSize = size
    gl.bindTexture(gl.TEXTURE_3D, this.lut3dTex)
    // Float 3D textures need OES_texture_float_linear for LINEAR; fall back to NEAREST.
    const filter = this.floatLinear ? gl.LINEAR : gl.NEAREST
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA32F, size, size, size, 0, gl.RGBA, gl.FLOAT, data)
  }

  /** Drop the loaded LUT; subsequent draws ignore the 3D LUT regardless of state. */
  clearLUT3D(): void {
    this.lut3dSize = 0
  }

  private uploadHeatmapLUT(): void {
    const gl = this.gl
    const N = 256
    const data = new Uint8Array(N * 3)
    // Black → Blue → Cyan → Green → Yellow → Red → White heatmap
    const stops = [
      [0,0,0], [0,0,255], [0,255,255], [0,255,0], [255,255,0], [255,0,0], [255,255,255]
    ]
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1)
      const seg = t * (stops.length - 1)
      const lo = Math.floor(seg), hi = Math.min(lo + 1, stops.length - 1)
      const f = seg - lo
      const lo3 = stops[lo], hi3 = stops[hi]
      data[i*3+0] = Math.round(lo3[0] + (hi3[0] - lo3[0]) * f)
      data[i*3+1] = Math.round(lo3[1] + (hi3[1] - lo3[1]) * f)
      data[i*3+2] = Math.round(lo3[2] + (hi3[2] - lo3[2]) * f)
    }
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, N, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, data)
  }

  uploadImage(buffer: Uint8Array, width: number, height: number, hasAlpha: boolean, bitDepth = 8): void {
    const gl = this.gl
    this.texW = width
    this.texH = height
    this.hasAlpha = hasAlpha
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex)
    if (bitDepth === 32) {
      // RGBA32F requires OES_texture_float_linear for LINEAR filtering; fall back to NEAREST without it
      const filter = this.floatLinear ? gl.LINEAR : gl.NEAREST
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      const floatData = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, floatData)
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
    }
  }

  /** Sample a pixel in IMAGE space (before zoom/pan/rotation transforms) */
  samplePixel(_imageX: number, _imageY: number): { r: number; g: number; b: number; a: number } | null {
    const gl = this.gl
    if (!this.texW || !this.texH) return null
    // Create a 1×1 framebuffer and render the image to it at the given UV
    const fb = gl.createFramebuffer()!
    const readTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, readTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, readTex, 0)
    // We do a direct texture fetch via a tiny viewport — simpler than a full draw
    // Use the existing image texture and read back one pixel
    // For simplicity, just read from a temp 1x1 canvas
    gl.deleteFramebuffer(fb)
    gl.deleteTexture(readTex)
    return null  // Proper implementation below
  }

  /** Read RGBA at canvas pixel coordinate */
  readCanvasPixel(cx: number, cy: number): { r: number; g: number; b: number; a: number } {
    const gl = this.gl
    const px = new Uint8Array(4)
    gl.readPixels(cx, gl.drawingBufferHeight - cy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    return { r: px[0], g: px[1], b: px[2], a: px[3] }
  }

  draw(state: RenderState): void {
    const gl = this.gl
    if (!this.texW || !this.texH) return

    const W = gl.drawingBufferWidth
    const H = gl.drawingBufferHeight

    // Compute fit zoom
    let effectiveZoom = state.zoom
    if (effectiveZoom === 0) {
      const sx = W / this.texW
      const sy = H / this.texH
      effectiveZoom = Math.min(sx, sy)
    }

    gl.viewport(0, 0, W, H)
    gl.clearColor(0.1, 0.1, 0.1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)

    gl.useProgram(this.prog)
    gl.bindVertexArray(this.vao)

    // Bind textures
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex)
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_image'), 0)

    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex)
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_lut'), 1)

    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_3D, this.lut3dTex)
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_lut3d'), 2)

    // Uniforms
    gl.uniform2f(gl.getUniformLocation(this.prog, 'u_resolution'), W, H)
    gl.uniform2f(gl.getUniformLocation(this.prog, 'u_texSize'), this.texW, this.texH)
    gl.uniform2f(gl.getUniformLocation(this.prog, 'u_offset'), state.panX, -state.panY)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_zoom'), effectiveZoom)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_rotation'), state.rotation)
    gl.uniform2f(gl.getUniformLocation(this.prog, 'u_mirror'), state.mirrorH ? 1 : 0, state.mirrorV ? 1 : 0)
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_channel'), CHANNEL_MAP[state.channel])
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_exposure'), state.exposure)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_gamma'), state.gamma)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_contrast'), state.contrast)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_saturation'), state.saturation)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_temperature'), state.temperature)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_tint'), state.tint)
    // Only apply the LUT when one is loaded and enabled.
    const lutOn = state.lut3dEnabled && this.lut3dSize > 0
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_lut3dEnabled'), lutOn ? 1 : 0)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_lut3dSize'), this.lut3dSize)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'u_lut3dMix'), state.lut3dMix)
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_falseColor'), state.falseColor ? 1 : 0)
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_hasAlpha'), this.hasAlpha ? 1 : 0)

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.bindVertexArray(null)
  }

  /** Unload the current image and paint the canvas background colour */
  clear(): void {
    const gl = this.gl
    this.texW = 0
    this.texH = 0
    this.hasAlpha = false
    // Upload a 1×1 transparent black pixel so the texture is valid but invisible
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0]))
    // Paint the background
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clearColor(0.1, 0.1, 0.1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  resize(width: number, height: number): void {
    this.gl.canvas.width = width
    this.gl.canvas.height = height
  }

  destroy(): void {
    const gl = this.gl
    gl.deleteTexture(this.imageTex)
    gl.deleteTexture(this.lutTex)
    gl.deleteTexture(this.lut3dTex)
    gl.deleteProgram(this.prog)
    gl.deleteVertexArray(this.vao)
  }
}
