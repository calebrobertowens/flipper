#version 300 es
precision highp float;

in vec2 a_position;
in vec2 a_texCoord;

uniform vec2 u_resolution;   // canvas size in pixels
uniform vec2 u_texSize;      // texture size in pixels
uniform vec2 u_offset;       // pan offset in pixels (from center)
uniform float u_zoom;        // scale factor
uniform float u_rotation;    // 0 | 90 | 180 | 270 (degrees)
uniform vec2 u_mirror;       // mirror.x = flip H, mirror.y = flip V

out vec2 v_texCoord;

vec2 rotate(vec2 uv, float deg) {
  float r = radians(deg);
  float c = cos(r); float s = sin(r);
  uv -= 0.5;
  uv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  uv += 0.5;
  return uv;
}

void main() {
  // Convert clip-space quad (-1..1) to screen pixel coords
  vec2 pixel = (a_position * 0.5 + 0.5) * u_resolution;

  // Center the image and apply zoom + pan
  vec2 imgSize = u_texSize * u_zoom;
  vec2 topLeft = (u_resolution - imgSize) * 0.5 + u_offset;

  // UV within the image
  vec2 uv = (pixel - topLeft) / imgSize;

  // WebGL textures have v=0 at the bottom, but image data is stored top-to-bottom.
  // Flip Y so the first uploaded row appears at the top of the image, not the bottom.
  uv.y = 1.0 - uv.y;

  // Apply mirror
  if (u_mirror.x > 0.5) uv.x = 1.0 - uv.x;
  if (u_mirror.y > 0.5) uv.y = 1.0 - uv.y;

  // Apply rotation
  if (u_rotation > 0.5) uv = rotate(uv, u_rotation);

  v_texCoord = uv;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
