#version 300 es
precision highp float;
precision highp sampler3D;

uniform sampler2D u_image;
uniform sampler2D u_lut;      // 1×256 heatmap LUT texture
uniform sampler3D u_lut3d;    // N×N×N colour-grading LUT
uniform bool  u_lut3dEnabled;
uniform float u_lut3dSize;    // edge length N of the cube
uniform float u_lut3dMix;     // 0..1 blend toward the LUT result
uniform int  u_channel;       // 0=RGB 1=R 2=G 3=B 4=A 5=RGBA_check 6=Lum 7=Hue 8=Sat 9=Val
uniform float u_exposure;     // stops, applied as pow(2, exposure)
uniform float u_gamma;        // gamma correction
uniform float u_contrast;     // 1.0 = neutral
uniform float u_saturation;   // 1.0 = neutral
uniform float u_temperature;  // -1..1, warm (+) / cool (-)
uniform float u_tint;         // -1..1, green (+) / magenta (-)
uniform bool u_falseColor;
uniform bool u_hasAlpha;

in vec2 v_texCoord;
out vec4 fragColor;

#define CH_RGB    0
#define CH_R      1
#define CH_G      2
#define CH_B      3
#define CH_A      4
#define CH_RGBA   5
#define CH_LUM    6
#define CH_HUE    7
#define CH_SAT    8
#define CH_VAL    9

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 checker(vec2 fragCoord, float size) {
  float c = mod(floor(fragCoord.x / size) + floor(fragCoord.y / size), 2.0);
  return vec3(mix(0.4, 0.6, c));
}

void main() {
  // Discard pixels outside [0,1] UV range (borders)
  if (v_texCoord.x < 0.0 || v_texCoord.x > 1.0 ||
      v_texCoord.y < 0.0 || v_texCoord.y > 1.0) {
    fragColor = vec4(0.1, 0.1, 0.1, 1.0);
    return;
  }

  vec4 s = texture(u_image, v_texCoord);

  // Exposure
  float expMul = pow(2.0, u_exposure);
  vec3 rgb = s.rgb * expMul;
  float alpha = s.a;

  // ── Primary colour correction (applied in the decoded value space) ──
  // White balance: temperature warms (+R, -B); tint shifts green↔magenta (+G)
  rgb.r *= 1.0 + u_temperature;
  rgb.b *= 1.0 - u_temperature;
  rgb.g *= 1.0 + u_tint;
  // Contrast around a 0.5 pivot
  rgb = (rgb - 0.5) * u_contrast + 0.5;
  // Saturation around luminance
  float ccLum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = mix(vec3(ccLum), rgb, u_saturation);

  // Gamma
  rgb = pow(clamp(rgb, 0.0, 1.0), vec3(1.0 / max(u_gamma, 0.01)));

  // 3D LUT: sample with a half-texel inset so endpoints land on texel centres.
  if (u_lut3dEnabled) {
    vec3 c = clamp(rgb, 0.0, 1.0);
    vec3 uvw = (c * (u_lut3dSize - 1.0) + 0.5) / u_lut3dSize;
    vec3 graded = texture(u_lut3d, uvw).rgb;
    rgb = mix(rgb, graded, u_lut3dMix);
  }

  float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 hsv = rgb2hsv(rgb);

  float val = 0.0;
  vec4 out4;

  if (u_channel == CH_RGB) {
    out4 = vec4(rgb, 1.0);
  } else if (u_channel == CH_R) {
    out4 = vec4(rgb.r, rgb.r, rgb.r, 1.0);
  } else if (u_channel == CH_G) {
    out4 = vec4(rgb.g, rgb.g, rgb.g, 1.0);
  } else if (u_channel == CH_B) {
    out4 = vec4(rgb.b, rgb.b, rgb.b, 1.0);
  } else if (u_channel == CH_A) {
    // Alpha channel: show checkerboard if no alpha data
    out4 = u_hasAlpha
      ? vec4(alpha, alpha, alpha, 1.0)
      : vec4(1.0, 0.0, 1.0, 1.0);  // magenta = no alpha
  } else if (u_channel == CH_RGBA) {
    vec3 bg = checker(gl_FragCoord.xy, 8.0);
    out4 = vec4(mix(bg, rgb, alpha), 1.0);
  } else if (u_channel == CH_LUM) {
    out4 = vec4(lum, lum, lum, 1.0);
    val = lum;
  } else if (u_channel == CH_HUE) {
    out4 = vec4(hsv.x, hsv.x, hsv.x, 1.0);
    val = hsv.x;
  } else if (u_channel == CH_SAT) {
    out4 = vec4(hsv.y, hsv.y, hsv.y, 1.0);
    val = hsv.y;
  } else if (u_channel == CH_VAL) {
    out4 = vec4(hsv.z, hsv.z, hsv.z, 1.0);
    val = hsv.z;
  } else {
    out4 = vec4(rgb, 1.0);
  }

  // False color LUT overlay (skip alpha/RGBA modes)
  if (u_falseColor && u_channel != CH_A && u_channel != CH_RGBA) {
    float t = (u_channel == CH_RGB) ? lum : out4.r;
    vec3 lutColor = texture(u_lut, vec2(t, 0.5)).rgb;
    out4 = vec4(lutColor, 1.0);
  }

  fragColor = out4;
}
