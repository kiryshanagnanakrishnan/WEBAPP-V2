/**
 * Surface de la Terre en WebGL : pour chaque pixel du disque, on retrouve la longitude et la latitude,
 * puis on lit l'image du monde (public/globe.webp, peinte par scripts/build-texture.mjs).
 * Le canvas se glisse sous celui des noms ; sans WebGL 2, `active` reste faux et la carte vectorielle suffit.
 */
const SOMMETS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const PIXELS = `#version 300 es
precision highp float;
uniform sampler2D monde;
uniform vec2 c; uniform float R, lon0, lat0, vue, image, nuit, largeur;
out vec4 sortie;
const float PI = 3.14159265;
void main() {
  vec2 q = (gl_FragCoord.xy - c) / R;
  float d = length(q);
  vec3 air = mix(vec3(.46, .73, .97), vec3(.25, .52, .92), nuit);
  float dehors = max(0., d - 1.);
  float halo = exp(-dehors * 34.) * mix(.3, .26, nuit) + exp(-dehors * 11.) * .1;
  vec4 fond = vec4(air, 1.) * halo * smoothstep(1.4, 1.1, d);
  float bord = smoothstep(1. + .9 / R, 1. - .9 / R, d);
  vec3 col = vec3(0.);
  if (bord > 0.) {
    vec2 s = q / max(1., d);
    float z = sqrt(max(0., 1. - dot(s, s)));
    float lat = asin(clamp(s.y * cos(lat0) + z * sin(lat0), -1., 1.));
    float lon = lon0 + atan(s.x, z * cos(lat0) - s.y * sin(lat0));
    float detail = log2(largeur / (2. * PI * R) / max(z, .2)) - .4;
    col = mix(vec3(.2, .49, .77), textureLod(monde, vec2(lon / (2. * PI) + .5, .5 - lat / PI), max(0., detail)).rgb, image);
    float jour = dot(vec3(s, z), normalize(vec3(-.35, .5, .9)));
    col *= mix(.8, 1.07, smoothstep(-.1, .95, jour));
    col = mix(col, vec3(.8, .92, 1.), pow(1. - z, 3.2) * .62);
    col = mix(col, col * vec3(.74, .79, .88), nuit);
  }
  // Un grain invisible casse les bandes du dégradé.
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  sortie = clamp(mix(fond, vec4(col, 1.), bord) + grain, 0., 1.) * vue;
}`;

export class Surface {
  active = false;
  private toile: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private arrivee = 0;
  private largeur = 4096;
  private vide = true;

  constructor(dessus: HTMLCanvasElement) {
    this.toile = document.createElement("canvas");
    this.toile.className = "pointer-events-none absolute inset-0 size-full";
    this.toile.setAttribute("aria-hidden", "true");
    this.gl = this.toile.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
    if (!this.gl || !this.preparer(this.gl)) return;
    dessus.before(this.toile);
    this.active = true;
    this.toile.addEventListener("webglcontextlost", () => { this.active = false; });
  }

  private preparer(gl: WebGL2RenderingContext): boolean {
    const programme = gl.createProgram();
    for (const [genre, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, PIXELS]] as const) {
      const s = gl.createShader(genre);
      if (!s) return false;
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(programme, s);
    }
    gl.linkProgram(programme);
    if (!gl.getProgramParameter(programme, gl.LINK_STATUS)) return false;
    gl.useProgram(programme);
    for (const nom of ["c", "R", "lon0", "lat0", "vue", "image", "nuit", "largeur"]) this.u[nom] = gl.getUniformLocation(programme, nom);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(programme, "p");
    gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([51, 125, 196]));
    const petit = Math.min(innerWidth, innerHeight) < 600 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
    const image = new Image();
    image.src = petit ? "/globe-2k.webp" : "/globe.webp";
    image.decode().then(() => {
      if (!this.active) return;
      this.largeur = image.naturalWidth;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.arrivee = performance.now();
    }, () => { this.active = false; });
    return true;
  }

  dimensionner(l: number, h: number) { this.toile.width = l; this.toile.height = h; this.vide = true; }

  dessiner(v: { centre: [number, number]; R: number; x: number; y: number }, vue: number, nuit: boolean) {
    const { gl, u } = this;
    if (!gl) return;
    const cachee = vue <= 0 || !this.active;
    if (cachee && this.vide) return;
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    this.vide = cachee;
    if (cachee) return;
    const { width: l, height: h } = this.toile;
    const rayon = v.R * 1.4, bas = h - v.y;
    const [x0, y0] = [Math.max(0, Math.floor(v.x - rayon)), Math.max(0, Math.floor(bas - rayon))];
    const [x1, y1] = [Math.min(l, Math.ceil(v.x + rayon)), Math.min(h, Math.ceil(bas + rayon))];
    if (x1 <= x0 || y1 <= y0) return;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0);
    gl.viewport(0, 0, l, h);
    const RAD = Math.PI / 180;
    gl.uniform2f(u.c, v.x, bas); gl.uniform1f(u.R, v.R);
    gl.uniform1f(u.lon0, v.centre[0] * RAD); gl.uniform1f(u.lat0, v.centre[1] * RAD);
    gl.uniform1f(u.vue, vue); gl.uniform1f(u.nuit, nuit ? 1 : 0); gl.uniform1f(u.largeur, this.largeur);
    gl.uniform1f(u.image, this.arrivee ? Math.min(1, (performance.now() - this.arrivee) / 500) : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  detruire() {
    this.active = false;
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.toile.remove();
  }
}
