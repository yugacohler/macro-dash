export const landscapeVertexShader = /* glsl */ `
attribute float aYield;
attribute float aInversion;
attribute vec3 aColor;

varying float vYield;
varying float vInversion;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vX;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vX = position.x;
  vYield = aYield;
  vInversion = aInversion;
  vColor = aColor;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const landscapeFragmentShader = /* glsl */ `
uniform float uActiveX;
uniform float uActiveWidth;

varying float vYield;
varying float vInversion;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vX;

void main() {
  vec3 albedo = pow(max(vColor, vec3(0.0)), vec3(2.2));
  vec3 normal = normalize(vNormalW);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 keyLight = normalize(vec3(0.32, 0.86, 0.22));
  vec3 fillLight = normalize(vec3(-0.55, 0.42, -0.4));
  float key = clamp(dot(normal, keyLight), 0.0, 1.0);
  float fill = clamp(dot(normal, fillLight), 0.0, 1.0);
  float rim = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.6);

  vec3 color = albedo * (0.2 + 1.08 * key + 0.3 * fill);
  color += vec3(0.72, 0.82, 1.0) * rim * 0.32;

  float integerFraction = fract(vYield);
  float integerDistance = min(integerFraction, 1.0 - integerFraction);
  float contour = 1.0 - smoothstep(0.0, 0.042, integerDistance);
  color += vec3(0.95, 0.94, 0.88) * contour * 0.78;

  float filament = smoothstep(0.06, 0.85, vInversion);
  vec3 accent = vec3(1.0, 0.16, 0.4);
  color += accent * filament * (0.42 + rim * 1.35 + key * 0.12);

  float sliceGlow = exp(-pow((vX - uActiveX) / uActiveWidth, 2.0));
  color += vec3(0.96, 0.94, 0.88) * sliceGlow * 0.9;

  float distanceToCamera = length(cameraPosition - vWorld);
  float fog = smoothstep(14.0, 46.0, distanceToCamera);
  color = mix(color, vec3(0.02745, 0.03137, 0.05098), fog);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
