import * as THREE from 'three';

const varyings = `
varying vec2 arenaPlane;
varying float arenaKind;
`;

const surface = `
vec2 arenaHash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
}
float arenaNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(arenaHash(i).x, arenaHash(i+vec2(1,0)).x, f.x),
               mix(arenaHash(i+vec2(0,1)).x, arenaHash(i+1.).x, f.x), f.y) - .5;
}

// Return a linear colour multiplier and relief in metres.
vec4 arenaFinish(vec2 p, float px) {
    if (arenaKind < .5 || abs(arenaKind-3.) < .5) return vec4(1,1,1,0);
    float wash = arenaNoise(p*1.7) * (1.-smoothstep(.12,.45,px));
    float grit = 0.;
    #ifndef ARENA_FAR
    if (px < .07) grit = arenaNoise(p*13.) * (1.-smoothstep(.025,.07,px));
    if (px < .015) grit += arenaNoise(p*71.) * (1.-smoothstep(.004,.015,px));
    #endif
    vec3 tint = vec3(1.);
    float h = .002*grit;
    if (arenaKind < 1.5 && px < .26) {
        // Jittered, slightly elongated rubble. Warp the edges before finding
        // the two closest centres so the joints remain continuous.
        vec2 q = p/vec2(.43,.32) + vec2(wash,-wash)*.27 + grit*.09;
        vec2 best = vec2(10.), seed = vec2(0.);
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
            vec2 cell = vec2(x,y);
            vec2 s = arenaHash(floor(q)+cell);
            vec2 r = cell+.5+(s-.5)*.76-fract(q);
            float d = dot(r,r);
            if(d < best.x) seed = s;
            best = vec2(min(best.x,d),min(best.y,max(best.x,d)));
        }
        float edge = .22*(sqrt(best.y)-sqrt(best.x));
        float w = .008+.55*px;
        float face = smoothstep(.017-w,.017+w,edge);
        float fade = 1.-smoothstep(.07,.26,px);
        vec3 rock = vec3(1.065)+(seed.x-.5)*.33+(seed.y-.5)*vec3(.09,.01,-.16);
        tint = mix(tint,mix(vec3(.69,.64,.58),rock,face),fade);
        h += fade*face*(.013+.009*seed.x);
    }
    #ifndef ARENA_FAR
    // Running bond only on straight courses. Arch joints are modelled.
    if (abs(arenaKind-2.) < .5 && px < .09) {
        vec2 size = vec2(.268,.071);
        vec2 q = (p+.003*grit)/size;
        q.x += .5*mod(floor(q.y),2.);
        vec2 s = arenaHash(floor(q))-.5;
        vec2 d = (.5-abs(fract(q)-.5))*size;
        float w = .002+.52*px;
        float face = smoothstep(.005-w,.005+w,min(d.x,d.y));
        vec3 clay = vec3(.98,.90,.86)+s.x*.41+s.y*vec3(.04,.15,.24);
        float fade = 1.-smoothstep(.016,.048,px);
        tint = mix(vec3(1.+s.x*.25*(1.-smoothstep(.03,.09,px))),
                   mix(vec3(1.09,1.47,1.68),clay,face),fade);
        h += fade*face*(.004+.002*s.x);
    }
    #endif
    return vec4(tint*(1.+.19*wash+.24*grit),h);
}
`;

export function arenaMaterial(far) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .91 });
    if (far) mat.defines.ARENA_FAR = 1;
    mat.onBeforeCompile = shader => {
        shader.vertexShader = `attribute float masonry;\n` + varyings + shader.vertexShader.replace(
            '#include <begin_vertex>', `#include <begin_vertex>
            arenaKind = masonry;
            arenaPlane = abs(normal.y) > .78 ? position.xz :
                vec2(dot(position.xz, normalize(vec2(normal.z,-normal.x))), position.y);`);
        shader.fragmentShader = varyings + surface + shader.fragmentShader
            .replace('#include <color_fragment>', `#include <color_fragment>
                vec4 finishArena = arenaFinish(arenaPlane, length(fwidth(arenaPlane))*.707);
                diffuseColor.rgb *= finishArena.rgb;
                bool arenaRoof = abs(arenaKind-3.) < .5;`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
                if (arenaRoof) roughnessFactor = .54;`)
            .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
                if (arenaRoof) metalnessFactor = .32;`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
                #ifndef ARENA_FAR
                vec3 ax = -dFdx(vViewPosition), ay = -dFdy(vViewPosition);
                vec3 rx = cross(ay,normal), ry = cross(normal,ax);
                float detArena = dot(ax,rx);
                vec3 slopeArena = rx*dFdx(finishArena.a) + ry*dFdy(finishArena.a);
                normal = normalize(normal - sign(detArena)*slopeArena/max(abs(detArena),1.e-10));
                #endif`);
    };
    return mat;
}
