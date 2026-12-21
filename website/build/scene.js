// JIKO world — one continuous 3D forest, one camera. Scroll sets progress;
// idle clocks (breath / wander / events) keep it alive without scroll.
// THREE arrives via window.THREE (ESM r187 loader in index.html, or the
// global build inside the single-file preview). Bloom hook optional.
(function () {
    var canvas = document.getElementById('world');
    if (!canvas || !window.THREE) {
        document.body.classList.add('no-webgl');
        return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    var THREE = window.THREE;
    var phone = Math.min(window.innerWidth, window.innerHeight) < 768 || window.innerWidth < 768;
    var renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !phone, powerPreference: 'high-performance' });
    }
    catch (e) {
        document.body.classList.add('no-webgl');
        return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    var scene = new THREE.Scene();
    var VOID = new THREE.Color('#04100b');
    scene.background = VOID.clone();
    scene.fog = new THREE.FogExp2('#04100b', 0.05);
    var camera = new THREE.PerspectiveCamera(phone ? 62 : 50, window.innerWidth / window.innerHeight, 0.1, 220);
    camera.position.set(0, 3.2, 44);
    // Seeded random — same forest every visit.
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function rr(a, b) { return a + rnd() * (b - a); }
    function clamp01(x) { return Math.max(0, Math.min(1, x)); }
    function smooth(a, b, x) { var t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    // Piecewise keyframe track: [[p, value], ...]
    function track(keys, p) {
        if (p <= keys[0][0])
            return keys[0][1];
        for (var i = 1; i < keys.length; i++) {
            if (p <= keys[i][0]) {
                var t = smooth(keys[i - 1][0], keys[i][0], p);
                return lerp(keys[i - 1][1], keys[i][1], t);
            }
        }
        return keys[keys.length - 1][1];
    }
    scene.add(new THREE.AmbientLight('#9fd8bb', 0.55));
    var moon = new THREE.PointLight('#6ff2b6', 260, 90, 1.9);
    moon.position.set(-9, 13, 9);
    scene.add(moon);
    var amberLight = new THREE.PointLight('#f2b24a', 0, 60, 1.8);
    amberLight.position.set(4, 5, 8);
    scene.add(amberLight);
    var rootLight = new THREE.PointLight('#6ff2b6', 0, 46, 1.7);
    rootLight.position.set(0, -3, 6);
    scene.add(rootLight);
    function grow(origin, dir, len, rad, depth, down, segs, ends) {
        var end = origin.clone().add(dir.clone().multiplyScalar(len));
        segs.push({ a: origin.clone(), b: end.clone(), r: rad, d: depth });
        if (depth >= (down ? 5 : 6) || rad < 0.02) {
            ends.push(end);
            return;
        }
        var kids = depth < 2 ? 3 : (rnd() < 0.72 ? 2 : 3);
        for (var i = 0; i < kids; i++) {
            var nd = dir.clone();
            nd.x += rr(-0.55, 0.55);
            nd.z += rr(-0.55, 0.55);
            nd.y += down ? rr(-0.5, -0.05) : rr(0.02, 0.5);
            if (depth === 0 && i === 0) {
                nd.x *= 0.25;
                nd.z *= 0.25;
            }
            nd.normalize();
            grow(end, nd, len * rr(0.66, 0.82), rad * rr(0.58, 0.72), depth + 1, down, segs, ends);
        }
        if (depth >= 3)
            ends.push(end);
    }
    var treeSegs = [], treeEnds = [];
    grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, 1, 0).normalize(), 3.1, 0.42, 0, false, treeSegs, treeEnds);
    var rootSegs = [], rootEnds = [];
    for (var ri = 0; ri < 5; ri++) {
        var ang = (ri / 5) * Math.PI * 2 + 0.4;
        grow(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(Math.cos(ang) * 0.85, -0.75, Math.sin(ang) * 0.85).normalize(), 1.7, 0.2, 0, true, rootSegs, rootEnds);
    }
    function instancedSegs(segs, mat) {
        var geo = new THREE.CylinderGeometry(0.68, 1, 1, 6, 1);
        var mesh = new THREE.InstancedMesh(geo, mat, segs.length);
        var m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        segs.forEach(function (s, i) {
            var dir = s.b.clone().sub(s.a);
            var len = dir.length();
            q.setFromUnitVectors(up, dir.clone().normalize());
            m.compose(s.a.clone().add(s.b).multiplyScalar(0.5), q, new THREE.Vector3(s.r, len, s.r));
            mesh.setMatrixAt(i, m);
        });
        mesh.instanceMatrix.needsUpdate = true;
        return mesh;
    }
    var barkMat = new THREE.MeshStandardMaterial({ color: '#1c2b20', roughness: 0.95, metalness: 0 });
    var procTree = instancedSegs(treeSegs, barkMat);
    procTree.visible = false; // original artwork tree is the hero; procedural tree retired
    scene.add(procTree);
    var rootMat = new THREE.MeshStandardMaterial({
        color: '#0d2417', roughness: 0.9, emissive: '#14402a', emissiveIntensity: 0.25,
        transparent: true, opacity: 0.25
    });
    scene.add(instancedSegs(rootSegs, rootMat));
    // ---- Canopy: instanced leaf points, season = uniforms ----
    function pointsMaterial(extra, frag) {
        return new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 }, uOpacity: { value: 1 }, uWind: { value: 0 },
                uColA: { value: new THREE.Color('#6ff2b6') }, uColB: { value: new THREE.Color('#1d7a4c') },
                uMix: { value: 0.4 }, uDensity: { value: 1 }, uCursor: { value: new THREE.Vector3(0, 4, 6) },
                uGather: { value: 0 }, uPulse: { value: 0 }
            },
            vertexShader: 'attribute float aSeed; attribute float aSize; varying float vSeed; varying float vFade;' +
                'uniform float uTime,uWind,uDensity,uGather,uPulse; uniform vec3 uCursor;' + extra,
            fragmentShader: 'varying float vSeed; varying float vFade; uniform vec3 uColA,uColB;' +
                'uniform float uOpacity,uMix,uTime,uPulse;' + frag
        });
    }
    var leafCount = phone ? 1300 : 2800;
    var leafPos = new Float32Array(leafCount * 3), leafSeed = new Float32Array(leafCount), leafSize = new Float32Array(leafCount);
    for (var li = 0; li < leafCount; li++) {
        var e = treeEnds[Math.floor(rnd() * treeEnds.length)] || new THREE.Vector3(0, 6, 0);
        leafPos[li * 3] = e.x + rr(-1.15, 1.15);
        leafPos[li * 3 + 1] = Math.max(2.4, e.y + rr(-0.9, 0.9));
        leafPos[li * 3 + 2] = e.z + rr(-1.15, 1.15);
        leafSeed[li] = rnd();
        leafSize[li] = rr(4, 9);
    }
    function makePoints(pos, seeds, sizes, mat) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
        g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        var pts = new THREE.Points(g, mat);
        pts.frustumCulled = false;
        return pts;
    }
    var canopyMat = pointsMaterial('void main(){ vSeed=aSeed; vec3 p=position;' +
        ' float sway=sin(uTime*0.7+aSeed*40.0+p.y*0.6)*0.14+sin(uTime*1.7+aSeed*90.0)*0.05;' +
        ' p.x+=sway*(0.6+uWind*2.2); p.z+=cos(uTime*0.55+aSeed*60.0)*0.1;' +
        ' p.y+=sin(uTime*0.9+aSeed*70.0)*0.06;' +
        ' vFade=step(aSeed,uDensity);' +
        ' vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=aSize*(26.0/-mv.z); gl_Position=projectionMatrix*mv; }', 'void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;' +
        ' float a=smoothstep(0.5,0.05,d)*0.42*uOpacity*vFade;' +
        ' vec3 col=mix(uColA,uColB,fract(vSeed*7.31));' +
        ' col*=0.62+0.38*sin(uTime*1.3+vSeed*80.0);' +
        ' gl_FragColor=vec4(col,a); }');
    var canopy = makePoints(leafPos, leafSeed, leafSize, canopyMat);
    canopy.visible = false;
    scene.add(canopy);
    var reflMat = canopyMat.clone();
    reflMat.uniforms = THREE.UniformsUtils.clone(canopyMat.uniforms);
    var reflection = makePoints(leafPos, leafSeed, leafSize, reflMat);
    reflection.scale.y = -0.92;
    reflection.position.y = 0.05;
    reflection.visible = false;
    scene.add(reflection);
    // ---- Ground + pool ----
    var groundMat = new THREE.MeshBasicMaterial({ color: '#071711', transparent: true, opacity: 0.35 });
    var ground = new THREE.Mesh(new THREE.CircleGeometry(130, 40), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    scene.add(ground);
    var poolMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uCursor: { value: new THREE.Vector2(0, 0) }, uRipple: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec2 vUv; uniform float uTime,uOpacity,uRipple; uniform vec2 uCursor;' +
            'void main(){ vec2 c=vUv-0.5; float r=length(c)*2.0;' +
            ' float rings=sin(r*46.0-uTime*2.2)*0.5+0.5;' +
            ' float cur=sin(length(vUv-uCursor)*60.0-uTime*5.0)*exp(-length(vUv-uCursor)*5.0)*0.35;' +
            ' float a=(0.020+0.018*rings+0.05*cur+uRipple*0.03)*smoothstep(1.0,0.55,r)*uOpacity;' +
            ' gl_FragColor=vec4(mix(vec3(0.04,0.16,0.11),vec3(0.95,0.70,0.29),cur*0.35),a); }'
    });
    var pool = new THREE.Mesh(new THREE.CircleGeometry(15, 48), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.02, 4);
    scene.add(pool);
    // ---- Fireflies (3 depth layers in one draw) ----
    var flyCount = phone ? 220 : 620;
    var flyPos = new Float32Array(flyCount * 3), flySeed = new Float32Array(flyCount), flySize = new Float32Array(flyCount);
    for (var fi = 0; fi < flyCount; fi++) {
        var layer = fi % 3;
        flyPos[fi * 3] = rr(-26, 26);
        flyPos[fi * 3 + 1] = rr(-1.5, 12);
        flyPos[fi * 3 + 2] = layer === 0 ? rr(8, 15) : layer === 1 ? rr(-6, 8) : rr(-18, -6);
        flySeed[fi] = rnd();
        flySize[fi] = layer === 0 ? rr(6, 10) : layer === 1 ? rr(4, 7) : rr(2.5, 4.5);
    }
    var flyMat = pointsMaterial('void main(){ vSeed=aSeed; vec3 p=position; float t=uTime*(0.24+aSeed*0.3);' +
        ' p.x+=sin(t*2.1+aSeed*120.0)*1.6+sin(t*5.3+aSeed*40.0)*0.4;' +
        ' p.y+=sin(t*1.7+aSeed*90.0)*0.9; p.z+=cos(t*1.9+aSeed*70.0)*1.4;' +
        ' p.x+=uWind*sin(aSeed*30.0)*2.0;' +
        ' vec3 toC=uCursor-p; float d=length(toC);' +
        ' float gather=uGather*smoothstep(9.0,1.5,d)*step(0.92,aSeed);' +
        ' p+=toC*gather*0.55;' +
        ' float scatter=smoothstep(2.6,0.4,d)*(1.0-uGather)*0.8;' +
        ' p-=normalize(toC+vec3(0.001))*scatter;' +
        ' vFade=(0.35+0.65*pow(0.5+0.5*sin(uTime*(0.7+aSeed)+aSeed*200.0),2.0))' +
        '*smoothstep(26.0,17.0,abs(position.x))*smoothstep(12.5,9.0,position.y)*smoothstep(-2.0,0.5,position.y);' +
        ' vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=aSize*(30.0/-mv.z); gl_Position=projectionMatrix*mv; }', 'void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;' +
        ' float a=smoothstep(0.5,0.0,d)*uOpacity*vFade;' +
        ' vec3 col=mix(uColA,uColB,step(0.82,vSeed));' +
        ' gl_FragColor=vec4(col*1.6,a); }');
    flyMat.uniforms.uColA.value = new THREE.Color('#6ff2b6');
    flyMat.uniforms.uColB.value = new THREE.Color('#f2b24a');
    scene.add(makePoints(flyPos, flySeed, flySize, flyMat));
    // ---- Cold grid (Scene 3) ----
    var gridCols = 64, gridRows = 34, gridCount = gridCols * gridRows;
    var gridPos = new Float32Array(gridCount * 3), gridSeed = new Float32Array(gridCount), gridSize = new Float32Array(gridCount);
    var gi = 0;
    for (var gx = 0; gx < gridCols; gx++)
        for (var gz = 0; gz < gridRows; gz++) {
            gridPos[gi * 3] = (gx - gridCols / 2) * 1.7;
            gridPos[gi * 3 + 1] = 0.12;
            gridPos[gi * 3 + 2] = 12 - gz * 1.7;
            gridSeed[gi] = rnd();
            gridSize[gi] = rr(5, 6.8);
            gi++;
        }
    var gridMat = pointsMaterial('varying vec3 vWorld; void main(){ vSeed=aSeed; vec3 p=position;' +
        ' float blink=step(0.35,0.5+0.5*sin(uTime*(0.5+aSeed*0.8)+aSeed*300.0));' +
        ' float wave=0.5+0.5*sin(uTime*0.7+p.x*0.16+p.z*0.1);' +
        ' vFade=blink*(0.35+0.65*wave); vWorld=p;' +
        ' vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=aSize*(30.0/-mv.z); gl_Position=projectionMatrix*mv; }', 'varying vec3 vWorld; uniform vec3 uCursor;' +
        'void main(){ vec2 c=gl_PointCoord-0.5; if(max(abs(c.x),abs(c.y))>0.5) discard;' +
        ' float warm=smoothstep(7.0,0.5,distance(vWorld.xz,uCursor.xz));' +
        ' vec3 col=mix(vec3(0.45,0.55,0.50),vec3(0.95,0.70,0.29),warm);' +
        ' gl_FragColor=vec4(col,uOpacity*vFade*0.9); }');
    // grid frag needs uCursor declared in fragment scope
    gridMat.fragmentShader = 'varying float vSeed; varying float vFade; uniform float uOpacity; uniform vec3 uCursor; varying vec3 vWorld;' +
        'void main(){ vec2 c=gl_PointCoord-0.5; if(max(abs(c.x),abs(c.y))>0.5) discard;' +
        ' float warm=smoothstep(7.0,0.5,distance(vWorld.xz,uCursor.xz));' +
        ' vec3 col=mix(vec3(0.45,0.55,0.50),vec3(0.95,0.70,0.29),warm);' +
        ' gl_FragColor=vec4(col,uOpacity*vFade*0.9); }';
    gridMat.vertexShader = 'attribute float aSeed; attribute float aSize; varying float vSeed; varying float vFade; varying vec3 vWorld;' +
        'uniform float uTime; void main(){ vSeed=aSeed; vec3 p=position;' +
        ' float blink=step(0.35,0.5+0.5*sin(uTime*(0.5+aSeed*0.8)+aSeed*300.0));' +
        ' float wave=0.5+0.5*sin(uTime*0.7+p.x*0.16+p.z*0.1);' +
        ' vFade=blink*(0.35+0.65*wave); vWorld=p;' +
        ' vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=aSize*(30.0/-mv.z); gl_Position=projectionMatrix*mv; }';
    scene.add(makePoints(gridPos, gridSeed, gridSize, gridMat));
    // ---- Root pulses + nodes + underground dust ----
    var pulseCount = 130;
    var pulsePos = new Float32Array(pulseCount * 3), pulseSeed = new Float32Array(pulseCount), pulseSize = new Float32Array(pulseCount);
    for (var pi = 0; pi < pulseCount; pi++) {
        pulseSeed[pi] = rnd();
        pulseSize[pi] = rr(4, 8);
    }
    var pulseMat = pointsMaterial('void main(){ vSeed=aSeed; vFade=0.6+0.4*sin(uTime*3.0+aSeed*90.0);' +
        ' vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*(30.0/-mv.z)*(1.0+uPulse*0.7);' +
        ' gl_Position=projectionMatrix*mv; }', 'void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;' +
        ' float a=smoothstep(0.5,0.0,d)*uOpacity*vFade;' +
        ' gl_FragColor=vec4(mix(uColA,uColB,vSeed)*1.7,a); }');
    pulseMat.uniforms.uColA.value = new THREE.Color('#6ff2b6');
    pulseMat.uniforms.uColB.value = new THREE.Color('#f2b24a');
    var pulsePts = makePoints(pulsePos, pulseSeed, pulseSize, pulseMat);
    scene.add(pulsePts);
    var dustCount = phone ? 160 : 340;
    var dustPos = new Float32Array(dustCount * 3), dustSeed = new Float32Array(dustCount), dustSize = new Float32Array(dustCount);
    for (var di = 0; di < dustCount; di++) {
        dustPos[di * 3] = rr(-22, 22);
        dustPos[di * 3 + 1] = rr(-8, 2);
        dustPos[di * 3 + 2] = rr(-14, 12);
        dustSeed[di] = rnd();
        dustSize[di] = rr(2, 4.5);
    }
    var dustMat = pointsMaterial('void main(){ vSeed=aSeed; vec3 p=position; p.y+=mod(uTime*0.14+aSeed*8.0,8.0)-4.0;' +
        ' p.x+=sin(uTime*0.4+aSeed*80.0)*0.5; vFade=0.5*smoothstep(22.0,14.0,abs(position.x));' +
        ' vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=aSize*(26.0/-mv.z); gl_Position=projectionMatrix*mv; }', 'void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;' +
        ' gl_FragColor=vec4(uColA,smoothstep(0.5,0.0,d)*uOpacity*0.5); }');
    scene.add(makePoints(dustPos, dustSeed, dustSize, dustMat));
    // ---- Rings: mint orbit + THE amber traveller ----
    function glowTexture() {
        var c = document.createElement('canvas');
        c.width = c.height = 128;
        var ctx = c.getContext('2d');
        var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,0.85)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.28)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
    }
    var glowTex = glowTexture();
    function makeRing(radius, tube, color) {
        var grp = new THREE.Group();
        var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9 });
        grp.add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 140), mat));
        var halo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glowTex, color: color, transparent: true, opacity: 0.16,
            blending: THREE.AdditiveBlending, depthWrite: false
        }));
        halo.scale.set(radius * 2.15, radius * 2.15, 1);
        grp.add(halo);
        grp.userData = { mat: mat, halo: halo.material };
        scene.add(grp);
        return grp;
    }
    var mintRing = makeRing(5.4, 0.03, '#6ff2b6');
    mintRing.visible = false;
    var amberRing = makeRing(4.2, 0.045, '#f2b24a');
    amberRing.visible = false;
    // Moon/canopy glow sprite
    var moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: '#6ff2b6', transparent: true, opacity: 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false
    }));
    moonGlow.position.set(0, 6.4, -4);
    moonGlow.scale.set(19, 19, 1);
    scene.add(moonGlow);
    // Falling leaves (idle event)
    var leafSprites = [];
    for (var lsi = 0; lsi < 18; lsi++) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glowTex, color: lsi % 3 ? '#6ff2b6' : '#f2b24a', transparent: true, opacity: 0,
            blending: THREE.AdditiveBlending, depthWrite: false
        }));
        sp.scale.set(0.32, 0.32, 1);
        sp.userData = { phase: rnd() * 20, speed: rr(0.25, 0.5), x: rr(-6, 6), z: rr(-3, 6) };
        scene.add(sp);
        leafSprites.push(sp);
    }
    // ---- Camera + world state from progress ----
    var camKeys = [
        [0.000, [0, 3.2, 46], [0, 4.2, 0]],
        [0.055, [0, 3.1, 31], [0, 4.2, 0]],
        [0.110, [-2.2, 3.3, 16], [-2.5, 3.9, 0]],
        [0.170, [0, 3.6, 17.5], [0, 4.2, 0]],
        [0.240, [14.5, 4.2, 9], [0, 4.2, 0]],
        [0.295, [13, 4.6, -11], [0, 4.4, 0]],
        [0.340, [-3, 4.0, -17], [0, 4.4, 0]],
        [0.380, [0, 3.7, 17.5], [0, 4.2, 0]],
        [0.430, [0, 9.5, 33], [0, 0.5, -8]],
        [0.475, [0, 2.2, 17], [0, -2.4, 0]],
        [0.525, [-8, -2.4, 13], [0, -3.1, 0]],
        [0.580, [6.5, -3.0, 11.5], [0, -3.3, 0]],
        [0.630, [0, -3.0, 13], [0, -3.3, 0]],
        [0.675, [0, 1.3, 17.5], [0, 2.6, 0]],
        [0.730, [0, 1.7, 15.5], [0, 2.8, 0]],
        [0.825, [0, 2.3, 16.5], [0, 3.2, 0]],
        [0.880, [0, 2.9, 19.5], [0, 3.5, 0]],
        [0.935, [0, 3.1, 24], [0, 3.8, 0]],
        [1.000, [0, 3.5, 31], [0, 4.2, 0]]
    ];
    function camAt(p, idx) {
        if (p <= camKeys[0][0])
            return camKeys[0][idx].slice();
        for (var i = 1; i < camKeys.length; i++) {
            if (p <= camKeys[i][0]) {
                var t = smooth(camKeys[i - 1][0], camKeys[i][0], p);
                var a = camKeys[i - 1][idx], b = camKeys[i][idx];
                return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
            }
        }
        return camKeys[camKeys.length - 1][idx].slice();
    }
    var state = { p: 0, px: 0, py: 0, pointerOn: false, velocity: 0, heartPulse: 0, lastInput: performance.now() };
    var cursorWorld = new THREE.Vector3(0, 4, 6);
    var bgA = new THREE.Color(), bgB = new THREE.Color();
    var bgKeys = [
        [0, '#020a06'], [0.11, '#071711'], [0.29, '#0a1a20'], [0.34, '#08141c'],
        [0.43, '#050d10'], [0.55, '#030c07'], [0.73, '#071711'], [0.88, '#1a2b1a'], [1, '#2a3d24']
    ];
    function bgAt(p) {
        for (var i = 1; i < bgKeys.length; i++) {
            if (p <= bgKeys[i][0]) {
                bgA.set(bgKeys[i - 1][1]);
                bgB.set(bgKeys[i][1]);
                return bgA.lerp(bgB, smooth(bgKeys[i - 1][0], bgKeys[i][0], p));
            }
        }
        return bgA.set(bgKeys[bgKeys.length - 1][1]);
    }
    var colKeys = [
        [0.00, '#2c7a55', '#123d2a', 0.9], [0.11, '#6ff2b6', '#1d7a4c', 1],
        [0.20, '#8ff5c4', '#2c9a63', 1], [0.26, '#3fae72', '#14532f', 1],
        [0.29, '#f2b24a', '#8a5a1e', 0.5], [0.325, '#9fd8c8', '#33544a', 0.1],
        [0.40, '#5d7a6a', '#24382e', 0.35], [0.63, '#2c7a55', '#123d2a', 0.5],
        [0.73, '#6ff2b6', '#1d7a4c', 0.85], [0.88, '#c9f7a8', '#3f9a5c', 1],
        [1.00, '#6ff2b6', '#1d7a4c', 0.9]
    ];
    function applyProgress(p, t) {
        var pos = camAt(p, 1), look = camAt(p, 2);
        if (phone)
            pos[0] *= 0.45; // lateral arc, tree never leaves frame
        var sway = 0.15;
        camera.position.set(pos[0] + Math.sin(t * 0.32) * sway + state.px * 0.7, pos[1] + Math.sin(t * 0.45 + 1.3) * sway * 0.7 - state.py * 0.45, pos[2]);
        camera.lookAt(look[0] + state.px * 1.1, look[1] - state.py * 0.7, look[2]);
        scene.background = bgAt(p).clone();
        scene.fog.color.copy(scene.background);
        scene.fog.density = track([[0, 0.058], [0.055, 0.042], [0.11, 0.026], [0.34, 0.034], [0.43, 0.02],
            [0.55, 0.03], [0.73, 0.018], [0.88, 0.011], [1, 0.026]], p);
        // canopy season
        for (var i = 1; i < colKeys.length; i++) {
            if (p <= colKeys[i][0]) {
                var k = smooth(colKeys[i - 1][0], colKeys[i][0], p);
                canopyMat.uniforms.uColA.value.set(colKeys[i - 1][1]).lerp(new THREE.Color(colKeys[i][1]), k);
                canopyMat.uniforms.uColB.value.set(colKeys[i - 1][2]).lerp(new THREE.Color(colKeys[i][2]), k);
                canopyMat.uniforms.uDensity.value = lerp(colKeys[i - 1][3], colKeys[i][3], k);
                break;
            }
        }
        canopyMat.uniforms.uOpacity.value = track([[0, 0.02], [0.05, 0.35], [0.09, 1], [0.43, 0.55], [0.55, 0.3], [0.73, 0.95], [1, 0.9]], p);
        reflMat.uniforms.uColA.value.copy(canopyMat.uniforms.uColA.value);
        reflMat.uniforms.uColB.value.copy(canopyMat.uniforms.uColB.value);
        reflMat.uniforms.uDensity.value = canopyMat.uniforms.uDensity.value;
        reflMat.uniforms.uOpacity.value = track([[0, 0], [0.11, 0.34], [0.38, 0.2], [0.5, 0], [0.68, 0.42], [0.88, 0.3], [1, 0.15]], p);
        flyMat.uniforms.uOpacity.value = track([[0, 0.13], [0.06, 0.5], [0.11, 0.9], [0.29, 0.5], [0.325, 0.04], [0.43, 0], [0.63, 0], [0.7, 0.75], [0.88, 0.85], [1, 0.4]], p);
        gridMat.uniforms.uOpacity.value = 0; // square particles hata diye; thand andhere se
        pulseMat.uniforms.uOpacity.value = track([[0.46, 0], [0.52, 0.32], [0.65, 0.32], [0.7, 0]], p);
        dustMat.uniforms.uOpacity.value = track([[0.46, 0], [0.54, 0.22], [0.66, 0]], p);
        rootMat.opacity = track([[0, 0.06], [0.46, 0.08], [0.53, 0.16], [0.66, 0.13], [0.75, 0.07]], p);
        rootMat.emissiveIntensity = 0.04 + track([[0.46, 0], [0.58, 0.1], [0.66, 0.07]], p) + state.heartPulse * 0.22;
        groundMat.opacity = track([[0, 0.35], [0.46, 0.35], [0.52, 0.06], [0.65, 0.06], [0.7, 0.32]], p);
        poolMat.uniforms.uOpacity.value = track([[0, 0], [0.11, 0.85], [0.4, 0.12], [0.52, 0], [0.68, 1], [0.9, 0.7], [1, 0.3]], p);
        amberLight.intensity = track([[0, 0], [0.58, 30], [0.73, 55], [0.88, 190], [0.95, 40]], p);
        rootLight.intensity = track([[0.46, 0], [0.56, 24], [0.66, 18], [0.72, 0]], p) + state.heartPulse * 40;
        moon.intensity = track([[0, 60], [0.11, 260], [0.355, 120], [0.43, 26], [0.55, 22], [0.88, 200]], p);
        moonGlow.material.opacity = track([[0, 0.05], [0.11, 0.22], [0.43, 0.04], [0.55, 0], [0.73, 0.18], [0.88, 0.3], [1, 0.22]], p)
            * (0.85 + 0.15 * Math.sin(t * 0.9));
        // rings: mint orbits canopy; amber travels orbit -> heart -> pool -> portal
        var mintO = track([[0, 0], [0.09, 0.85], [0.4, 0.5], [0.5, 0], [0.7, 0.35], [0.88, 0.7], [1, 0.3]], p);
        mintRing.userData.mat.opacity = mintO;
        mintRing.userData.halo.opacity = mintO * 0.15;
        mintRing.position.set(0, 4.7 + Math.sin(t * 0.5) * 0.14, 0);
        mintRing.rotation.set(1.22 + Math.sin(t * 0.11) * 0.2, Math.sin(t * 0.07) * 0.38, 0.28 + Math.cos(t * 0.05) * 0.12);
        var ringPos, ringScale, ringTilt;
        var orbitPos = [Math.sin(t * 0.16) * 1.4, 4.7 + Math.cos(t * 0.13) * 0.5, Math.cos(t * 0.16) * 1.4];
        if (p < 0.5) {
            ringPos = [orbitPos];
            ringScale = 1;
            ringTilt = 1.05 + Math.sin(t * 0.09) * 0.3;
        }
        else if (p < 0.66) {
            var k1 = smooth(0.5, 0.6, p);
            ringPos = [[lerp(orbitPos[0], 0, k1), lerp(orbitPos[1], -2.85, k1), lerp(orbitPos[2], 1.5, k1)]];
            ringScale = lerp(1, 0.6, k1);
            ringTilt = lerp(1.05, 0.06, k1);
        }
        else if (p < 0.825) {
            var k2 = smooth(0.66, 0.74, p);
            ringPos = [[0, lerp(-2.85, 0.22, k2), lerp(1.5, 5.5, k2)]];
            ringScale = lerp(0.6, 0.78, k2);
            ringTilt = lerp(0.06, 1.45, k2);
        }
        else {
            var k3 = smooth(0.825, 0.885, p);
            ringPos = [[0, lerp(0.22, 3.5, k3), lerp(5.5, 6.2, k3)]];
            ringScale = lerp(0.78, 1.08, k3) * (1 - smooth(0.93, 1, p) * 0.35) * (1 + Math.sin(t * 1.25) * 0.03);
            ringTilt = lerp(1.45, 0.05, k3);
        }
        amberRing.position.set(ringPos[0][0], ringPos[0][1], ringPos[0][2]);
        amberRing.scale.setScalar(ringScale);
        amberRing.rotation.set(ringTilt, Math.sin(t * 0.14) * 0.2, Math.cos(t * 0.1) * 0.12);
        var amberO = track([[0, 0], [0.09, 0.95], [0.43, 0.25], [0.52, 0.95], [0.93, 0.95], [1, 0.14]], p);
        amberRing.userData.mat.opacity = amberO * (0.85 + 0.15 * Math.sin(t * 1.25) + state.heartPulse * 0.4);
        amberRing.userData.halo.opacity = amberO * (0.15 + state.heartPulse * 0.3);
        // falling leaves: spring petals + autumn embers
        var leafO = track([[0.17, 0], [0.21, 0.8], [0.26, 0.15], [0.315, 0.9], [0.36, 0], [0.85, 0.4], [0.93, 0]], p);
        leafSprites.forEach(function (sp) {
            var u = sp.userData;
            var fall = ((t * u.speed + u.phase) % 9) / 9;
            sp.position.set(u.x + Math.sin(t * 0.8 + u.phase) * 1.2, 8.4 - fall * 8.2, u.z);
            sp.material.opacity = leafO * Math.sin(fall * Math.PI) * 0.75;
        });
    }
    var clock = new THREE.Clock();
    var frame = 0, raf = 0;
    function tick() {
        raf = requestAnimationFrame(tick);
        if (document.hidden)
            return;
        frame++;
        var stillFor = performance.now() - state.lastInput;
        if (stillFor > 10000 && frame % 2 === 1)
            return; // battery kindness, 30fps idle
        var t = clock.getElapsedTime();
        var dt = 0.016; // postprocessing ko nominal frame time; asal delta clock kha jata hai
        state.heartPulse *= 0.94;
        state.velocity *= 0.92;
        // cursor world point on z=4 plane
        var vec = new THREE.Vector3(state.px, -state.py, 0.5).unproject(camera);
        var dir = vec.sub(camera.position).normalize();
        var dist = (4 - camera.position.z) / (dir.z || -1);
        if (isFinite(dist) && dist > 0)
            cursorWorld.copy(camera.position).add(dir.multiplyScalar(dist));
        [canopyMat, flyMat, gridMat].forEach(function (m) { m.uniforms.uCursor.value.copy(cursorWorld); });
        flyMat.uniforms.uGather.value += (((stillFor > 1800 && state.pointerOn) ? 1 : 0) - flyMat.uniforms.uGather.value) * 0.02;
        poolMat.uniforms.uCursor.value.set(0.5 + state.px * 0.42, 0.5 + state.py * 0.42);
        poolMat.uniforms.uRipple.value = 0.5 + 0.5 * Math.sin(t * 0.7);
        [canopyMat, reflMat, flyMat, gridMat, pulseMat, dustMat].forEach(function (m) {
            m.uniforms.uTime.value = t;
            m.uniforms.uWind.value = Math.min(1, Math.abs(state.velocity));
            m.uniforms.uPulse.value = state.heartPulse;
        });
        poolMat.uniforms.uTime.value = t;
        // root pulses travel along branches (simplex-flavoured speeds if loaded)
        var noise = window.__jikoNoise;
        for (var i = 0; i < pulseCount; i++) {
            var seg = rootSegs[Math.floor(pulseSeed[i] * rootSegs.length) % rootSegs.length];
            var wob = noise ? noise(i * 0.37, t * 0.22) * 0.12 : Math.sin(t + i) * 0.05;
            var tt = (t * (0.1 + pulseSeed[i] * 0.16) + pulseSeed[i] * 7 + wob) % 1;
            pulsePos[i * 3] = lerp(seg.a.x, seg.b.x, tt);
            pulsePos[i * 3 + 1] = lerp(seg.a.y, seg.b.y, tt);
            pulsePos[i * 3 + 2] = lerp(seg.a.z, seg.b.z, tt);
        }
        pulsePts.geometry.attributes.position.needsUpdate = true;
        applyProgress(state.p, t);
        var post = window.__jikoPostRender;
        if (post)
            post(dt);
        else
            renderer.render(scene, camera);
    }
    tick();
    window.addEventListener('resize', function () {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        var postResize = window.__jikoPostResize;
        if (postResize)
            postResize(window.innerWidth, window.innerHeight);
    });
    window.__jikoScene = {
        renderer: renderer, scene: scene, camera: camera, state: state,
        setProgress: function (p) { state.p = clamp01(p); state.lastInput = performance.now(); },
        setPointer: function (nx, ny, on) {
            state.px = nx;
            state.py = ny;
            state.pointerOn = on;
            state.lastInput = performance.now();
        },
        setVelocity: function (v) { state.velocity = v; },
        pulseHeart: function () { state.heartPulse = 1; }
    };
})();
