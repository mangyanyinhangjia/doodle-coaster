(() => {
  'use strict';
  const T = window.THREE;
  const TAU = Math.PI * 2, up = new T.Vector3(0, 1, 0);
  const cream = 0xfff6da, white = 0xfffefa, red = 0xf64231, berry = 0xbc3133;
  const ink = 0x233f53, slate = 0x386279, wood = 0x8e4c30, brass = 0xffb52a;
  const colors = new Map();
  const palette = (list, i) => list[Math.abs(i | 0) % list.length];

  function mesh(group, geo, color, x = 0, y = 0, z = 0) {
    if (!colors.has(color)) colors.set(color, new T.MeshLambertMaterial({ color, flatShading: true }));
    const m = new T.Mesh(geo, colors.get(color));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function box(g, c, x, y, z, w, h, d) {
    return mesh(g, new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  function tower(g, c, y0, y1, r0, r1 = r0, sides = 16) {
    return mesh(g, new T.CylinderGeometry(r1, r0, y1 - y0, sides), c, 0, (y0 + y1) * .5);
  }
  function rod(g, c, a, b, r, sides = 6) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const v = end.sub(start);
    const m = mesh(g, new T.CylinderGeometry(r, r, v.length(), sides), c);
    m.position.copy(start).addScaledVector(v, .5);
    m.quaternion.setFromUnitVectors(up, v.normalize());
    return m;
  }
  function surface(g, c, vertices) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    return mesh(g, geo, c);
  }
  function pennant(g, c, x, y, z, size) {
    const a = [x, y, z], b = [x, y - size * .49, z], d = [x + size * .1, y - size * .19, z + size];
    surface(g, c, [...a, ...b, ...d, ...a, ...d, ...b]);
  }
  const radial = (r, y, a) => [r * Math.cos(a), y, r * Math.sin(a)];

  function balloon(index = 0) {
    const g = new T.Group();
    const [color, trim] = palette([[0xff4924, 0xd22a22], [0xffc029, 0xf38b17], [0xff6299, 0xd72b67]], index);
    // The seam between each pair of gores is inset so the folds catch the sun.
    const rows = [[4.10, 1.16], [4.38, 1.18], [5.16, 1.71], [8.04, 4.48],
      [10.48, 5.99], [12.86, 6.52], [15.10, 6.11], [16.87, 4.99],
      [18.24, 3.28], [18.95, 1.30], [19.04, .55]];
    const panels = 12, facets = 3;
    const parts = new Map([[color, []], [cream, []], [trim, []]]);
    function vertex(row, j) {
      const [y, r] = rows[row];
      const inset = j % facets === 0 ? Math.min(.29, r * .052) : 0;
      return radial(r - inset, y, TAU * (j + .25) / (panels * facets));
    }
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < panels * facets; j++) {
        const fill = i === 0 || i === rows.length - 2 ? trim : (Math.floor(j / facets) % 2 ? color : cream);
        const a = vertex(i, j), b = vertex(i + 1, j), d = vertex(i, j + 1), e = vertex(i + 1, j + 1);
        parts.get(fill).push(...a, ...b, ...e, ...a, ...e, ...d);
      }
    }
    for (const [c, vertices] of parts) surface(g, c, vertices);
    tower(g, trim, 18.98, 19.08, .86, .48, 12);
    tower(g, ink, 4.03, 4.13, 1.17, 1.17, 12);
    tower(g, 0xcf7731, 0, 1.33, .92, 1.18, 8);
    tower(g, wood, .08, .20, .97, .99, 8);
    tower(g, 0xf7ac49, .62, .76, 1.06, 1.10, 8);
    tower(g, wood, 1.27, 1.48, 1.23, 1.23, 8);
    tower(g, ink, 1.48, 1.52, 1.04, 1.04, 8);
    for (let j = 0; j < 4; j++) {
      const a = (j + .5) * TAU / 4;
      rod(g, ink, radial(1.09, 1.40, a), radial(1.11, 4.11, a), .052);
      rod(g, ink, radial(1.1, 2.28, a), radial(1.70, 5.19, a), .034);
    }
    rod(g, ink, [-.8, 2.6, -.8], [.8, 2.6, .8], .059);
    tower(g, slate, 2.43, 2.96, .34, .46, 8);
    tower(g, brass, 2.96, 3.94, .27, .04, 7);
    return g;
  }

  function gallery(g, y, radius, height, posts) {
    for (let i = 0; i < posts; i++) {
      const a = i * TAU / posts;
      const top = radial(radius, y + height, a);
      rod(g, ink, radial(radius, y, a), top, .055, 4);
      rod(g, ink, top, radial(radius, y + height, a + TAU / posts), .07, 5);
    }
  }
  function porthole(g, y, angle, r, size) {
    rod(g, ink, radial(r - .15, y, angle), radial(r + .11, y, angle), size, 10);
    rod(g, 0x8ce0f4, radial(r + .10, y, angle), radial(r + .14, y, angle), size * .68, 10);
  }
  function lighthouse() {
    const g = new T.Group();
    tower(g, slate, 0, .66, 3.38, 3.32);
    tower(g, cream, .66, 1.18, 3.18, 3.04);
    for (let i = 0; i < 4; i++) {
      tower(g, i % 2 ? red : white, 1.18 + i * 3.29, 1.18 + (i + 1) * 3.29,
        2.96 - i * .26, 2.96 - (i + 1) * .26);
    }
    box(g, ink, -2.92, 2.10, 0, .28, 2.89, 1.34);
    rod(g, ink, [-2.74, 3.5, 0], [-3.06, 3.5, 0], .67, 12);
    box(g, 0x258693, -3.07, 2.07, 0, .08, 2.72, 1.05);
    box(g, brass, -3.14, 1.96, .35, .09, .12, .12);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        porthole(g, 6.07 + i * 3.29, j * TAU / 4, 2.57 - i * .26, .42);
      }
    }
    tower(g, berry, 14.34, 14.88, 1.92, 2.92);
    tower(g, ink, 14.88, 15.13, 3.04);
    gallery(g, 15.12, 2.87, .98, 16);
    tower(g, white, 15.11, 15.91, 1.66, 1.63, 10);
    tower(g, ink, 15.91, 16.12, 1.80, 1.80, 10);
    tower(g, 0xffdd68, 16.12, 18.37, 1.51, 1.51, 10);
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10;
      rod(g, ink, radial(1.53, 16, a), radial(1.53, 18.40, a), .10, 5);
    }
    tower(g, ink, 18.36, 18.56, 1.98, 1.98, 12);
    tower(g, red, 18.56, 19.96, 2.08, .19, 12);
    tower(g, ink, 19.90, 21.62, .10, .08, 6);
    pennant(g, red, 0, 21.55, .06, 1.82);
    return g;
  }

  function sailboat(index = 0) {
    const g = new T.Group();
    const accent = palette([0xff5430, 0xffbb1b, 0x2385ca, 0xf94c82], index);
    // Each cross-section defines a point on the keel, chine and gunwale.
    const outline = [[-2.58, .52, .73], [-1.52, .89, .66], [.18, .94, .65], [1.63, .62, .77], [3.12, .015, 1.01]];
    const hull = [], stripe = [], deck = [];
    for (let i = 0; i < outline.length - 1; i++) {
      const [z, w, y] = outline[i], [z1, w1, y1] = outline[i + 1];
      deck.push(-w,y,z, -w1,y1,z1, w1,y1,z1, -w,y,z, w1,y1,z1, w,y,z);
      for (const side of [-1, 1]) {
        const a = [side * w * .5, -.1, z + .12], b = [side * w, y, z];
        const d = [side * w1 * .5, -.1, z1 + .12], e = [side * w1, y1, z1];
        const m = [side * w * .88, y * .74, z + .03], n = [side * w1 * .88, y1 * .74, z1 + .03];
        const face = (v, p, q, r, s) => v.push(...(side > 0 ? [p,q,r,p,r,s] : [p,s,r,p,r,q]).flat());
        face(hull, a, m, n, d);
        face(stripe, m, b, e, n);
      }
    }
    hull.push(-.26,-.1,-2.46, -.52,.73,-2.58, .52,.73,-2.58, -.26,-.1,-2.46, .52,.73,-2.58, .26,-.1,-2.46);
    surface(g, white, hull);
    surface(g, accent, stripe);
    surface(g, wood, deck);
    box(g, cream, 0, .88, -.56, 1.16, .49, 1.77);
    box(g, ink, 0, .99, -.55, 1.19, .16, 1.42);
    box(g, white, 0, 1.16, -.53, 1.26, .14, 1.77);
    rod(g, slate, [0, .65, .31], [0, 6.32, .31], .052);
    rod(g, wood, [0, 1.51, -2.59], [0, 1.51, .31], .047);
    // Mirrored faces keep the canvas visible from both sides of the boat.
    function sail(z0, z1, y0, y1, accentAt) {
      const body = [], band = [];
      const at = (t, s) => [-.14 * Math.sin(s * Math.PI) * (1 - t), y0 + (y1 - y0) * t, z0 + (z1 - z0) * (1 - t) * s];
      for (const [lo, hi, dest] of [[0, accentAt, body], [accentAt, accentAt + .115, band], [accentAt + .115, 1, body]]) {
        for (let j = 0; j < 2; j++) {
          const a = at(lo, j / 2), b = at(lo, (j + 1) / 2), d = at(hi, j / 2), e = at(hi, (j + 1) / 2);
          dest.push(...a,...b,...d, ...a,...d,...b);
          if (hi < 1) dest.push(...d,...b,...e, ...d,...e,...b);
        }
      }
      surface(g, white, body);
      surface(g, accent, band);
    }
    sail(.20, -2.53, 1.58, 6.03, .15);
    sail(.43, 2.81, 1.20, 5.64, .23);
    pennant(g, accent, 0, 6.28, .31, .94);
    return g;
  }

  function windmill() {
    const g = new T.Group();
    tower(g, slate, 0, .6, 3.08, 3.02, 12);
    tower(g, cream, .60, 10.50, 2.94, 1.80, 12);
    tower(g, red, 10.50, 12.72, 2.44, .15, 12);
    tower(g, berry, 10.34, 10.58, 2.45, 2.45, 12);
    tower(g, wood, 4.30, 4.54, 3.22, 3.22, 12);
    gallery(g, 4.54, 3.12, .90, 12);
    box(g, wood, -2.85, 1.51, 0, .27, 2.30, 1.18);
    for (let j = 0; j < 4; j++) porthole(g, 6.65, j * TAU / 4, 2.21, .44);
    rod(g, ink, [-1.50, 9.43, 0], [-3.63, 9.43, 0], .53, 10);
    for (let i = 0; i < 4; i++) {
      const blade = new T.Group();
      g.add(blade);
      blade.position.set(-3.41, 9.43, 0);
      blade.rotation.x = i * TAU / 4 + .63;
      box(blade, wood, 0, 3.29, 0, .23, 6.36, .22);
      box(blade, white, 0, 4.22, .56, .105, 4.32, .99);
      box(blade, berry, 0, 4.22, 1.08, .14, 4.42, .11);
      for (let j = 0; j < 6; j++) {
        box(blade, wood, 0, 2.04 + j * .87, .53, .15, .087, 1.18);
      }
    }
    rod(g, red, [-3.52, 9.43, 0], [-3.88, 9.43, 0], .64, 10);
    rod(g, brass, [-3.84, 9.43, 0], [-3.98, 9.43, 0], .29, 10);
    return g;
  }
  window.ParkProps = { balloon, lighthouse, sailboat, windmill };
})();
