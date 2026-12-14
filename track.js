// The drawing is a side elevation. Distances, velocities and time use SI units.
(function (root) {
  "use strict";
  const W = 216, H = 58, BASE = 7, UP = [0, 1, 0], Z = [0, 0, 1];
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const add = (a, b, t=1) => [a[0]+b[0]*t, a[1]+b[1]*t, a[2]+b[2]*t];
  const mul = (a, t) => [a[0]*t, a[1]*t, a[2]*t];
  const mix = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
  const size = a => Math.sqrt(dot(a, a));
  const unit = a => mul(a, 1 / (size(a) || 1));
  const dist = (a, b) => size(add(a, b, -1));
  const perpendicular = (a, f) => add(a, f, -dot(a, f));

  // Sample by distance so moving the pen slowly doesn't change the shape.
  function resample(points, spacing) {
    const lengths = [0];
    let length = 0;
    for (let i=1; i<points.length; i++) {
      length += dist(points[i-1], points[i]);
      lengths.push(length);
    }
    const n = clamp(Math.ceil(length/spacing), 32, 8192);
    const path = [points[0]];
    for (let i=1, k=1; i<n; i++) {
      const s = length*i/n;
      while (k<points.length-1 && lengths[k]<=s) k++;
      path.push(mix(points[k-1], points[k], (s-lengths[k-1])/(lengths[k]-lengths[k-1] || 1)));
    }
    path.push(points[points.length-1]);
    return {path, length, n, step: length/n};
  }

  // Three moving averages approximate a Gaussian with linear endpoint extension.
  function soften(values, radius) {
    const n = values.length-1;
    const r = clamp(Math.round(radius), 1, Math.floor(n/4));
    for (let k=0; k<3; k++) {
      const out = [values[0]];
      const at = i => i<0 ? 2*values[0]-values[-i] :
        i>n ? 2*values[n]-values[2*n-i] : values[i];
      let sum = values[0]*(2*r+1);
      for (let i=1; i<n; i++) {
        sum += at(i+r)-at(i-r-1);
        out.push(sum/(2*r+1));
      }
      out.push(values[n]);
      values = out;
    }
    return values;
  }
  function smoothPath(path, radius) {
    const c = [0,1,2].map(k => soften(path.map(a => a[k]), radius));
    return path.map((_, i) => [c[0][i], c[1][i], c[2][i]]);
  }

  function centerline(points) {
    const raw = [];
    for (const q of points || []) {
      if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) continue;
      const a = [(clamp(q.x,0,1)-.5)*W, BASE+(1-clamp(q.y,0,1))*H, 0];
      if (!raw.length || dist(raw[raw.length-1], a)>.02) raw.push(a);
    }
    if (raw.length<2) {
      const y = raw.length ? raw[0][1] : 25;
      raw.splice(0, raw.length, [-92,y,0], [92,y,0]);
    }
    const {path, n, length, step} = resample(raw, .55);
    const sigma = 3.65*Math.max(1, Math.sqrt(length/420));
    const curve = smoothPath(path, sigma/step);
    const extraDepth = Math.max(0, 155-length);
    let depth = 0;
    // Leave extra clearance at cusps and crossings. The gentle lateral bends
    // depend on x so a loop stays recognisable even when it doubles back.
    for (let i=0; i<=n; i++) {
      const a = curve[i];
      if (i) {
        const dx = a[0]-curve[i-1][0], dy = a[1]-curve[i-1][1];
        const v2 = Math.min(1, (dx*dx+dy*dy)/(step*step));
        const drift = .055+.20*clamp((i*step-6)/18,0,1);
        depth += step*(drift+.88*(1-v2)) + extraDepth/n;
      }
      const x = a[0]-curve[0][0];
      a[2] = depth + 8*(1-Math.cos(x/23)) - 3.9*(1-Math.cos(x/13));
    }
    const rough = resample(curve, .44);
    // Bound scene complexity for very long scribbles.
    const scale = Math.min(1, 595/rough.length);
    const center = (curve[0][2]+curve[n][2])*.5;
    const depthScale = Math.min(scale, 232 / Math.max(1,curve[n][2]-curve[0][2]));
    const scaled = rough.path.map(a => [a[0]*scale, BASE+(a[1]-BASE)*scale, (a[2]-center)*depthScale]);
    const smoothing = 1.75+4*(1-scale);
    const result = resample(smoothPath(scaled, smoothing/(rough.step*scale)), .35);
    result.scale = scale;
    return result;
  }

  function build(points) {
    const {path, length, n, step, scale} = centerline(points);
    const f = path.map((_,i) => unit(add(path[Math.min(n,i+1)], path[Math.max(0,i-1)], -1)));
    const r = [], speed = [], bank = [];
    const maxHeight = Math.max(...path.map(p => p[1]));
    // Stabilize ordinary hills against the horizon. When a stroke doubles
    // back, transport the frame so a vertical loop can invert and recover.
    const travelX = path.reduce((sum,p,i) => sum+(i ? Math.abs(p[0]-path[i-1][0]) : 0), 0);
    const useHorizon = travelX-Math.abs(path[n][0]-path[0][0])<4*scale || Math.abs(f[0][2])>.9;
    let right = cross(f[0], UP);
    if (!useHorizon && Math.abs(f[0][0])<.1) {
      const ahead = path[Math.min(n, Math.round(8/step))][0]-path[0][0];
      right = mul(perpendicular(Z, f[0]), ahead<0 ? -1 : 1);
    }
    for (let i=0; i<=n; i++) {
      if (useHorizon) {
        right = unit(cross(f[i], UP));
      } else {
        const projected = perpendicular(right, f[i]);
        right = unit(size(projected)>1e-6 ? projected : cross(f[i], UP));
        let ref = perpendicular(Z, f[i]);
        const weight = size(ref);
        if (weight>1e-6) {
          ref = mul(ref, (dot(right,ref)<0 ? -1 : 1)/weight);
          right = unit(mix(right, ref, Math.min(1,step/4.5)*weight*weight));
        }
      }
      r.push(right);
      const d = Math.max(1, Math.round(1/step));
      const lo = Math.max(0,i-d), hi = Math.min(n,i+d);
      const curvature = mul(add(f[hi], f[lo], -1), 1/((hi-lo)*step));
      const gravity = Math.sqrt(10*10 + 2*9.81*(maxHeight-path[i][1]));
      const k = Math.max(.001, size(curvature));
      const limit = Math.min(Math.sqrt(40/k), 3.35/k);
      speed.push(Math.min(gravity, Math.max(3.2, limit)));
      bank.push(dot(curvature, right));
    }
    // Powered launch, gravity and a brake run with bounded acceleration.
    speed[0] = Math.min(speed[0], 6);
    speed[n] = Math.min(speed[n], 4.5);
    for (let i=1; i<=n; i++) speed[i] = Math.min(speed[i], Math.sqrt(speed[i-1]**2+2*9.81*step));
    for (let i=n-1; i>=0; i--) speed[i] = Math.min(speed[i], Math.sqrt(speed[i+1]**2+2*10.5*step));
    let duration = 0;
    for (let i=1; i<=n; i++) {
      const dv = speed[i]-speed[i-1];
      duration += Math.abs(dv)<1e-7 ? step/speed[i] : step*Math.log1p(dv/speed[i-1])/dv;
    }
    const pace = clamp(duration/17.5, .78, 1.28);
    duration /= pace;
    const angles = soften(bank.map((k,i) => {
      speed[i] *= pace;
      return clamp(Math.atan(k*speed[i]**2/18), -.50, .50);
    }), 4.25/step);
    for (let i=0; i<=n; i++) {
      const u = cross(r[i], f[i]);
      r[i] = add(mul(r[i],Math.cos(angles[i])), u, -Math.sin(angles[i]));
    }
    function sample(s) {
      const t = clamp(Number(s)||0,0,length)/step;
      const i = Math.min(n-1,Math.floor(t)), w = t-i;
      const p = mix(path[i], path[i+1], w);
      const forward = unit(mix(f[i], f[i+1], w));
      const up = unit(cross(mix(r[i], r[i+1], w), forward));
      return {
        p, f: forward, u: up, r: cross(forward,up),
        x: clamp(.5+p[0]/(W*scale),0,1), y: clamp(1-(p[1]-BASE)/(H*scale),0,1),
        speed: speed[i]+(speed[i+1]-speed[i])*w
      };
    }
    return {length, duration, maxSpeed: Math.max(...speed), maxHeight, sample};
  }
  root.CoasterTrack = {build};
})(typeof window !== "undefined" ? window : globalThis);
