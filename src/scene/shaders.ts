const srgbToLinearGlsl = /* glsl */ `
vec3 srgbToLinear(vec3 color) {
  vec3 low = color / 12.92;
  vec3 high = pow((color + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(vec3(0.04045), color));
}
`;

export const landscapeVertexShader = /* glsl */ `
attribute float aYield;
attribute float aInversion;
attribute float aRidge;

varying float vYield;
varying float vInversion;
varying float vRidge;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vX;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vX = position.x;
  vYield = aYield;
  vInversion = aInversion;
  vRidge = aRidge;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const landscapeFragmentShader = /* glsl */ `
uniform sampler2D uRamp;
uniform float uActiveX;
uniform float uActiveWidth;
uniform float uRampMax;
uniform float uStudy;
uniform vec3 uFog;
uniform vec3 uAccent;
uniform vec3 uSlice;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform vec3 uBrass;
uniform float uFogNear;
uniform float uFogFar;
uniform float uAmbient;
uniform float uKey;
uniform float uFill;
uniform float uWrap;
uniform float uRelief;
uniform vec3 uKeyDir;
uniform vec3 uFillDir;

varying float vYield;
varying float vInversion;
varying float vRidge;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vX;

${srgbToLinearGlsl}

float iso(float coord, float width) {
  float fw = clamp(fwidth(coord), 0.0001, 0.055);
  float dist = min(fract(coord), 1.0 - fract(coord));
  return 1.0 - smoothstep(width * fw, (width + 1.15) * fw, dist);
}

void main() {
  float span = max(uRampMax, 0.0001);
  float t = clamp(vYield / span, 0.0, 1.0);
  vec3 albedo = srgbToLinear(texture2D(uRamp, vec2(t, 0.5)).rgb);
  vec3 normal = normalize(vNormalW);
  float ndl = dot(normal, uKeyDir);
  float wrapped = clamp((ndl + uWrap) / (1.0 + max(uWrap, 0.0001)), 0.0, 1.0);
  float key = mix(clamp(ndl, 0.0, 1.0), wrapped, step(0.001, uWrap));
  float fill = clamp(dot(normal, uFillDir), 0.0, 1.0);
  float up = clamp(normal.y, 0.0, 1.0);
  float ao = mix(1.0, mix(0.55, 1.0, up), clamp(uRelief, 0.0, 1.0));
  float shade = (uAmbient + uKey * key + uFill * fill) * ao;
  vec3 color = albedo * shade;

  float intaglio = 1.0 - step(0.5, uStudy);
  float editorial = step(1.5, uStudy);
  float alabaster = clamp(1.0 - intaglio - editorial, 0.0, 1.0);

  vec3 brassLit = uBrass * (0.55 + 0.7 * key);
  color = mix(color, brassLit, clamp(vRidge, 0.0, 1.0) * 0.42 * editorial);

  float filament = smoothstep(0.05, 0.82, vInversion);
  vec3 accentLit = uAccent * (0.4 + 0.95 * key + 0.12 * fill);
  color = mix(color, accentLit, filament * 0.74);

  float major = iso(vYield, 0.9);
  float minor = iso(vYield * 2.0, 0.42);
  float hair = iso(vYield * 4.0, 0.16);
  float engraved = clamp(major + minor * 0.55 + hair * 0.2, 0.0, 1.0);
  float band = iso(vYield, 2.2);
  float razor = iso(vYield, 0.48);
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  vec3 reliefLine = mix(uPaper, uInk, step(0.34, luma));
  color = mix(color, uInk, engraved * intaglio);
  color = mix(color, reliefLine, band * alabaster);
  color = mix(color, uInk, razor * editorial);

  float slice = exp(-pow((vX - uActiveX) / max(uActiveWidth, 0.0001), 2.0));
  color = mix(color, uSlice, slice * mix(0.58, 0.84, editorial));

  float fog = smoothstep(uFogNear, uFogFar, length(cameraPosition - vWorld));
  color = mix(color, uFog, fog);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const worldVertexShader = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const uvVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const paperFragmentShader = /* glsl */ `
varying vec3 vWorld;
uniform vec3 uNear;
uniform vec3 uFar;
void main() {
  float depth = smoothstep(4.0, -24.0, vWorld.z);
  vec3 color = mix(uNear, uFar, depth);
  float edge = smoothstep(16.0, 36.0, abs(vWorld.x));
  color = mix(color, uFar, edge * 0.45);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const backdropFragmentShader = /* glsl */ `
varying vec2 vUv;

${srgbToLinearGlsl}

void main() {
  vec3 cotton = srgbToLinear(vec3(0.965, 0.957, 0.925));
  vec3 horizon = srgbToLinear(vec3(0.910, 0.890, 0.831));
  vec3 sky = srgbToLinear(vec3(0.937, 0.925, 0.882));
  vec3 color = mix(cotton, horizon, smoothstep(0.0, 0.46, vUv.y));
  color = mix(color, sky, smoothstep(0.4, 1.0, vUv.y));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const plinthFragmentShader = /* glsl */ `
varying vec3 vWorld;

${srgbToLinearGlsl}

float gridLine(vec2 coord, float scale, float pixelWidth) {
  vec2 scaled = coord * scale;
  vec2 dist = min(fract(scaled), 1.0 - fract(scaled));
  vec2 fw = max(fwidth(scaled), vec2(0.0001));
  vec2 mask = 1.0 - smoothstep(pixelWidth * fw, (pixelWidth + 1.1) * fw, dist);
  return max(mask.x, mask.y);
}

void main() {
  float fine = gridLine(vWorld.xz, 1.0, 0.55);
  float major = gridLine(vWorld.xz, 0.25, 0.85);
  vec3 paper = srgbToLinear(vec3(0.953, 0.969, 0.957));
  vec3 fineInk = srgbToLinear(vec3(0.545, 0.690, 0.604));
  vec3 boldInk = srgbToLinear(vec3(0.176, 0.416, 0.298));
  vec3 color = mix(paper, fineInk, fine);
  color = mix(color, boldInk, major);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const contactShadowFragmentShader = /* glsl */ `
varying vec3 vWorld;

${srgbToLinearGlsl}

void main() {
  float dx = vWorld.x / 16.2;
  float dz = vWorld.z / 5.15;
  float shade = smoothstep(1.12, 0.28, dx * dx * 0.82 + dz * dz);
  vec3 ink = srgbToLinear(vec3(0.024, 0.090, 0.055));
  gl_FragColor = vec4(ink, shade * 0.22);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
