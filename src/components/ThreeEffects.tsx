import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';

interface AIShape {
  id: string;
  type: 'circle' | 'triangle' | 'heart' | 'star' | 'tree';
  x: number;
  y: number;
}

interface HandsInteraction {
  mode: 'None' | 'EnergyField' | 'GatherEnergy' | 'EnergyBlast' | 'Portal' | 'Cyberpunk';
  distance: number;
  leftHand?: { palmCenter: { x: number; y: number; z: number } };
  rightHand?: { palmCenter: { x: number; y: number; z: number } };
}

interface ThreeEffectsProps {
  handsInteraction: HandsInteraction;
  currentScene: string; // 'tree' | 'starry' | 'city' | 'ocean' | 'volcano' | 'scifi' | 'desert' | 'snow'
  season: 'dormant' | 'spring' | 'summer' | 'autumn' | 'winter';
  aiShapes: AIShape[];
}

export const ThreeEffects: React.FC<ThreeEffectsProps> = ({
  handsInteraction,
  currentScene,
  season,
  aiShapes,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // 用 Ref 存下 props，避免任何 props 改变导致重绘重新挂载 WebGL 上下文，彻底解决内存泄露与卡屏
  const propsRef = useRef({ handsInteraction, currentScene, season, aiShapes });
  useEffect(() => {
    propsRef.current = { handsInteraction, currentScene, season, aiShapes };
  }, [handsInteraction, currentScene, season, aiShapes]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // --- 1. 初始化 Three.js 基础组件 ---
    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    
    // 透视相机，用于营造空间深度感
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.set(0, 0, 5);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.domElement.className = 'three-effects-canvas';
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.4));
    container.appendChild(renderer.domElement);

    // --- 2. 基础视觉元素：全息网格与粒子星空 ---
    const defaultColor = 0x00e5ff; // 默认全息青

    // 科技感网格底座
    const gridHelper = new THREE.GridHelper(20, 40, defaultColor, defaultColor);
    gridHelper.position.y = -2;
    gridHelper.material.opacity = 0.35;
    gridHelper.material.transparent = true;
    scene.add(gridHelper);

    // 漂浮星空粒子背景
    const particleCount = 520;
    const particleGeometry = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    const particleSpeeds: number[] = [];

    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 15;
      particlePositions[i + 1] = (Math.random() - 0.5) * 10;
      particlePositions[i + 2] = (Math.random() - 0.5) * 10 - 2;
      particleSpeeds.push(0.01 + Math.random() * 0.02);
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    
    const particleMaterial = new THREE.PointsMaterial({
      color: defaultColor,
      size: 0.075,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
    });

    const starParticles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(starParticles);

    // --- 3. 手势特效容器与材质 ---
    // 3.1 聚能粒子系统
    const gatherCount = 180;
    const gatherGeo = new THREE.BufferGeometry();
    const gatherPos = new Float32Array(gatherCount * 3);
    const gatherOrigins = new Float32Array(gatherCount * 3);

    for (let i = 0; i < gatherCount * 3; i += 3) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const r = 1.5 + Math.random() * 1.5; 
      
      gatherPos[i] = r * Math.sin(phi) * Math.cos(theta);
      gatherPos[i + 1] = r * Math.sin(phi) * Math.sin(theta);
      gatherPos[i + 2] = r * Math.cos(phi);

      gatherOrigins[i] = gatherPos[i];
      gatherOrigins[i + 1] = gatherPos[i + 1];
      gatherOrigins[i + 2] = gatherPos[i + 2];
    }
    gatherGeo.setAttribute('position', new THREE.BufferAttribute(gatherPos, 3));
    const gatherMat = new THREE.PointsMaterial({
      color: 0x00ffcc,
      size: 0.08,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const gatherParticles = new THREE.Points(gatherGeo, gatherMat);
    scene.add(gatherParticles);

    // 聚能核心发光球
    const gatherCoreGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const gatherCoreMat = new THREE.MeshBasicMaterial({
      color: 0x00ffaa,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      wireframe: true,
    });
    const gatherCore = new THREE.Mesh(gatherCoreGeo, gatherCoreMat);
    scene.add(gatherCore);

    // 3.2 能量爆发冲击波 (Ring)
    const ringGeo = new THREE.RingGeometry(0.1, 0.2, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff0055,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const blastRing = new THREE.Mesh(ringGeo, ringMat);
    scene.add(blastRing);

    // 能量爆发喷射粒子
    const blastPartCount = 90;
    const blastPartGeo = new THREE.BufferGeometry();
    const blastPartPos = new Float32Array(blastPartCount * 3);
    const blastPartVels = new Float32Array(blastPartCount * 3);
    
    blastPartGeo.setAttribute('position', new THREE.BufferAttribute(blastPartPos, 3));
    const blastPartMat = new THREE.PointsMaterial({
      color: 0xff3300,
      size: 0.07,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const blastParticles = new THREE.Points(blastPartGeo, blastPartMat);
    scene.add(blastParticles);
    let blastAge = 0; 

    // 3.3 传送门及传送门旋转粒子
    const portalGeo = new THREE.TorusGeometry(0.8, 0.04, 8, 48);
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.0,
      wireframe: true,
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);
    scene.add(portal);

    const portalPartCount = 80;
    const portalPartGeo = new THREE.BufferGeometry();
    const portalPartPos = new Float32Array(portalPartCount * 3);
    const portalPartAngles: number[] = [];
    const portalPartRadii: number[] = [];
    for (let i = 0; i < portalPartCount; i++) {
      portalPartAngles.push(Math.random() * Math.PI * 2);
      portalPartRadii.push(0.75 + Math.random() * 0.1);
    }
    portalPartGeo.setAttribute('position', new THREE.BufferAttribute(portalPartPos, 3));
    const portalPartMat = new THREE.PointsMaterial({
      color: 0xffdd44,
      size: 0.06,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const portalParticles = new THREE.Points(portalPartGeo, portalPartMat);
    scene.add(portalParticles);

    // 3.4 蓝色能量防护罩 (EnergyField)
    const shieldGeo = new THREE.SphereGeometry(0.7, 16, 16);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x00aaff,
      transparent: true,
      opacity: 0.0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
    });
    const energyShield = new THREE.Mesh(shieldGeo, shieldMat);
    scene.add(energyShield);

    const shieldRingGeo = new THREE.RingGeometry(0.68, 0.72, 32);
    const shieldRingMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const shieldRing = new THREE.Mesh(shieldRingGeo, shieldRingMat);
    scene.add(shieldRing);

    // --- 4. 8大预设场景 Group 创建 ---
    // 4.1 科技树场景
    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    const makeBranch = (
      parentGroup: THREE.Group,
      start: THREE.Vector3,
      dir: THREE.Vector3,
      length: number,
      thickness: number,
      depth: number
    ) => {
      if (depth > 4) return;

      const end = start.clone().add(dir.clone().multiplyScalar(length));
      const path = new THREE.LineCurve3(start, end);
      const geom = new THREE.TubeGeometry(path, 8, thickness, 6, false);
      const mat = new THREE.MeshBasicMaterial({
        color: defaultColor,
        transparent: true,
        opacity: 0.7 - depth * 0.1,
        wireframe: true,
      });
      const branchMesh = new THREE.Mesh(geom, mat);
      parentGroup.add(branchMesh);

      const branchCount = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < branchCount; i++) {
        const nextDir = dir.clone()
          .applyAxisAngle(new THREE.Vector3(1, 0, 0), (Math.random() - 0.5) * 0.6)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 1.2)
          .normalize();
        makeBranch(
          parentGroup,
          end,
          nextDir,
          length * 0.75,
          thickness * 0.65,
          depth + 1
        );
      }
    };

    const generateTree = () => {
      while (treeGroup.children.length > 0) {
        treeGroup.remove(treeGroup.children[0]);
      }
      makeBranch(treeGroup, new THREE.Vector3(0, -2, 0), new THREE.Vector3(0, 1, 0), 1.1, 0.08, 0);
    };
    generateTree();

    // 4.1.1 树叶粒子
    const leafCount = 190;
    const leafGeo = new THREE.BufferGeometry();
    const leafPos = new Float32Array(leafCount * 3);
    const leafVel = new Float32Array(leafCount * 3);
    for (let i = 0; i < leafCount * 3; i += 3) {
      leafPos[i] = (Math.random() - 0.5) * 1.5;
      leafPos[i + 1] = 0.2 + (Math.random() - 0.5) * 1.2;
      leafPos[i + 2] = (Math.random() - 0.5) * 1.5;
      leafVel[i] = (Math.random() - 0.5) * 0.01;
      leafVel[i + 1] = -0.015 - Math.random() * 0.02;
      leafVel[i + 2] = (Math.random() - 0.5) * 0.01;
    }
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    const leafMat = new THREE.PointsMaterial({
      color: 0x00ff88,
      size: 0.07,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });
    const leafParticles = new THREE.Points(leafGeo, leafMat);
    treeGroup.add(leafParticles);

    // 春天樱花/花朵花瓣 Group
    const blossomsGroup = new THREE.Group();
    treeGroup.add(blossomsGroup);
    const blossomGeo = new THREE.IcosahedronGeometry(0.04, 1);
    const blossomMat = new THREE.MeshBasicMaterial({ color: 0xffaacc, transparent: true, opacity: 0.0, wireframe: true });
    for (let i = 0; i < 40; i++) {
      const blossom = new THREE.Mesh(blossomGeo, blossomMat);
      blossom.position.set((Math.random() - 0.5) * 1.4, 0.1 + Math.random() * 1.0, (Math.random() - 0.5) * 1.4);
      blossomsGroup.add(blossom);
    }

    // 夏天金色阳光粒子
    const sunRaysCount = 36;
    const sunRaysGeo = new THREE.BufferGeometry();
    const sunRaysPos = new Float32Array(sunRaysCount * 3);
    for (let i = 0; i < sunRaysCount * 3; i += 3) {
      sunRaysPos[i] = (Math.random() - 0.5) * 4;
      sunRaysPos[i + 1] = -2 + Math.random() * 5;
      sunRaysPos[i + 2] = (Math.random() - 0.5) * 4;
    }
    sunRaysGeo.setAttribute('position', new THREE.BufferAttribute(sunRaysPos, 3));
    const sunRaysMat = new THREE.PointsMaterial({
      color: 0xffdd44,
      size: 0.08,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const sunRays = new THREE.Points(sunRaysGeo, sunRaysMat);
    treeGroup.add(sunRays);

    // 夏天蝴蝶粒子飞舞
    const butterflyCount = 4;
    const butterflies: THREE.Mesh[] = [];
    const bfGeo = new THREE.BufferGeometry();
    const bfVertices = new Float32Array([
      -0.08, 0, 0,  0, 0.06, 0,  0, -0.06, 0, // 左翅
       0.08, 0, 0,  0, 0.06, 0,  0, -0.06, 0  // 右翅
    ]);
    bfGeo.setAttribute('position', new THREE.BufferAttribute(bfVertices, 3));
    const bfMat = new THREE.MeshBasicMaterial({ color: 0x00ffaa, side: THREE.DoubleSide, transparent: true, opacity: 0.0, wireframe: true });
    for (let i = 0; i < butterflyCount; i++) {
      const bf = new THREE.Mesh(bfGeo, bfMat);
      bf.position.set((Math.random() - 0.5) * 2, -0.5 + Math.random() * 2, (Math.random() - 0.5) * 2);
      treeGroup.add(bf);
      butterflies.push(bf);
    }

    // 4.2 赛博深空星云场景 (starry)
    const starryGroup = new THREE.Group();
    scene.add(starryGroup);
    const starryCount = 420;
    const starryGeo = new THREE.BufferGeometry();
    const starryPositions = new Float32Array(starryCount * 3);
    const starrySpeeds: number[] = [];
    const starryAngles: number[] = [];
    const starryDistances: number[] = [];
    for (let i = 0; i < starryCount; i++) {
      const arm = Math.random() < 0.5 ? 0 : Math.PI;
      const theta = Math.random() * 8;
      const r = 0.1 + theta * 0.35 + (Math.random() - 0.5) * 0.25;
      const x = Math.cos(theta + arm) * r;
      const y = (Math.random() - 0.5) * 0.3;
      const z = Math.sin(theta + arm) * r;

      starryPositions[i * 3] = x;
      starryPositions[i * 3 + 1] = y;
      starryPositions[i * 3 + 2] = z;

      starryDistances.push(Math.sqrt(x*x + z*z));
      starryAngles.push(Math.atan2(z, x));
      starrySpeeds.push(0.015 + Math.random() * 0.01);
    }
    starryGeo.setAttribute('position', new THREE.BufferAttribute(starryPositions, 3));
    const starryMat = new THREE.PointsMaterial({
      color: 0x5500ff,
      size: 0.07,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const starryNebula = new THREE.Points(starryGeo, starryMat);
    starryGroup.add(starryNebula);

    // 4.3 虚拟城市夜景场景 (city)
    const cityGroup = new THREE.Group();
    scene.add(cityGroup);
    const buildingCount = 16;
    const buildingMeshes: THREE.LineSegments[] = [];
    const buildingOffsets: number[] = [];
    const buildingHeights: number[] = [];
    for (let i = 0; i < buildingCount; i++) {
      const bH = 1.0 + Math.random() * 2.2;
      const bW = 0.3 + Math.random() * 0.4;
      const bD = 0.3 + Math.random() * 0.4;
      
      const geom = new THREE.BoxGeometry(bW, bH, bD);
      const edges = new THREE.EdgesGeometry(geom);
      const mat = new THREE.LineBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.0,
      });
      const line = new THREE.LineSegments(edges, mat);
      
      const posX = (Math.random() - 0.5) * 5;
      const posZ = -1.0 + (Math.random() - 0.5) * 3;
      line.position.set(posX, -2 + bH / 2, posZ);
      
      cityGroup.add(line);
      buildingMeshes.push(line);
      buildingHeights.push(bH);
      buildingOffsets.push(Math.random() * Math.PI * 2);
    }

    // 4.4 全息亚特兰蒂斯海洋场景 (ocean)
    const oceanGroup = new THREE.Group();
    scene.add(oceanGroup);
    const oceanGeom = new THREE.PlaneGeometry(12, 12, 24, 24);
    const oceanMat = new THREE.MeshBasicMaterial({
      color: 0x00aaff,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
    });
    const oceanMesh = new THREE.Mesh(oceanGeom, oceanMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = -1.6;
    oceanGroup.add(oceanMesh);

    // 4.5 全息火山场景 (volcano)
    const volcanoGroup = new THREE.Group();
    scene.add(volcanoGroup);
    
    const vConeGeo = new THREE.ConeGeometry(1.4, 1.6, 6, 6, true);
    const vConeMat = new THREE.MeshBasicMaterial({
      color: 0xff4400,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
    });
    const volcanoCone = new THREE.Mesh(vConeGeo, vConeMat);
    volcanoCone.position.y = -1.2;
    volcanoGroup.add(volcanoCone);

    const sparkCount = 100;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVels = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount * 3; i += 3) {
      sparkPos[i] = 0;
      sparkPos[i + 1] = -0.4;
      sparkPos[i + 2] = 0;

      sparkVels[i] = (Math.random() - 0.5) * 0.02;
      sparkVels[i + 1] = 0.03 + Math.random() * 0.04;
      sparkVels[i + 2] = (Math.random() - 0.5) * 0.02;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffaa00,
      size: 0.05,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const volcanoSparks = new THREE.Points(sparkGeo, sparkMat);
    volcanoGroup.add(volcanoSparks);

    // 4.6 钢铁侠贾维斯 HUD 场景 (scifi)
    const scifiGroup = new THREE.Group();
    scene.add(scifiGroup);
    
    const hudRing1 = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 1.25, 48),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, wireframe: true })
    );
    hudRing1.position.z = -1;
    scifiGroup.add(hudRing1);

    const hudRing2 = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 0.9, 32),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, wireframe: true })
    );
    hudRing2.position.z = -0.9;
    scifiGroup.add(hudRing2);

    const hudCrosshair = new THREE.Group();
    const crossX = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.15, 0, 0), new THREE.Vector3(0.15, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.0 })
    );
    const crossY = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.15, 0), new THREE.Vector3(0, 0.15, 0)]),
      new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.0 })
    );
    hudCrosshair.add(crossX, crossY);
    hudCrosshair.position.z = -0.8;
    scifiGroup.add(hudCrosshair);

    // 4.7 霓虹沙漠绿洲场景 (desert)
    const desertGroup = new THREE.Group();
    scene.add(desertGroup);
    
    const duneGeom = new THREE.PlaneGeometry(12, 12, 15, 15);
    const duneMat = new THREE.MeshBasicMaterial({
      color: 0xff8800,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
    });
    const dunePosAttr = duneGeom.attributes.position;
    for (let i = 0; i < dunePosAttr.count; i++) {
      const x = dunePosAttr.getX(i);
      const z = dunePosAttr.getY(i);
      const yVal = Math.sin(x * 0.4) * 0.3 + Math.cos(z * 0.3) * 0.2;
      dunePosAttr.setZ(i, yVal);
    }
    dunePosAttr.needsUpdate = true;

    const duneMesh = new THREE.Mesh(duneGeom, duneMat);
    duneMesh.rotation.x = -Math.PI / 2;
    duneMesh.position.y = -1.6;
    desertGroup.add(duneMesh);

    const sunGeo = new THREE.SphereGeometry(1.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
    });
    const digitalSun = new THREE.Mesh(sunGeo, sunMat);
    digitalSun.position.set(0, -1.5, -2);
    desertGroup.add(digitalSun);

    // 4.8 冰雪量子矩阵场景 (snow)
    const snowGroup = new THREE.Group();
    scene.add(snowGroup);

    const snowCount = 260;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(snowCount * 3);
    const snowVels = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount * 3; i += 3) {
      snowPos[i] = (Math.random() - 0.5) * 10;
      snowPos[i + 1] = 3 + Math.random() * 5;
      snowPos[i + 2] = (Math.random() - 0.5) * 10;
      snowVels[i] = (Math.random() - 0.5) * 0.01;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.05,
      transparent: true,
      opacity: 0.0,
    });
    const snowParticles = new THREE.Points(snowGeo, snowMat);
    snowGroup.add(snowParticles);

    const matrixCount = 125; 
    const matrixGeo = new THREE.BufferGeometry();
    const matrixPos = new Float32Array(matrixCount * 3);
    let idx = 0;
    for (let x = -2; x <= 2; x++) {
      for (let y = -1; y <= 3; y++) {
        for (let z = -2; z <= 2; z++) {
          matrixPos[idx * 3] = x * 0.8;
          matrixPos[idx * 3 + 1] = y * 0.8 - 1.2;
          matrixPos[idx * 3 + 2] = z * 0.8;
          idx++;
        }
      }
    }
    matrixGeo.setAttribute('position', new THREE.BufferAttribute(matrixPos, 3));
    const matrixMat = new THREE.PointsMaterial({
      color: 0x88ccff,
      size: 0.04,
      transparent: true,
      opacity: 0.0,
    });
    const quantumMatrix = new THREE.Points(matrixGeo, matrixMat);
    snowGroup.add(quantumMatrix);


    // --- 5. AI 图形对象池 ---
    const aiGroup = new THREE.Group();
    scene.add(aiGroup);

    // 存储 AI 生成物体的运行数据，用于动画
    const animatedAIObjects: {
      mesh: THREE.Object3D;
      type: string;
      createTime: number;
    }[] = [];

    const syncAIShapes = (currAiShapes: AIShape[]) => {
      const currentIds = new Set(currAiShapes.map((s) => s.id));
      for (let i = animatedAIObjects.length - 1; i >= 0; i--) {
        const obj = animatedAIObjects[i];
        if (!currentIds.has(obj.mesh.name)) {
          aiGroup.remove(obj.mesh);
          animatedAIObjects.splice(i, 1);
        }
      }

      currAiShapes.forEach((shape) => {
        const exists = animatedAIObjects.some((o) => o.mesh.name === shape.id);
        if (exists) return;

        const posX = (shape.x - 0.5) * 6;
        const posY = -(shape.y - 0.5) * 4;

        let geom: THREE.BufferGeometry;
        let mat: THREE.Material;
        let mesh: THREE.Object3D;

        if (shape.type === 'circle') {
          geom = new THREE.SphereGeometry(0.35, 12, 12);
          mat = new THREE.MeshBasicMaterial({ color: 0xffaa00, wireframe: true });
          const sphere = new THREE.Mesh(geom, mat);
          
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.42, 0.48, 24),
            new THREE.MeshBasicMaterial({ color: 0xffdd44, side: THREE.DoubleSide })
          );
          
          const group = new THREE.Group();
          group.add(sphere);
          group.add(ring);
          mesh = group;
        } else if (shape.type === 'triangle') {
          geom = new THREE.ConeGeometry(0.4, 0.6, 4);
          mat = new THREE.MeshBasicMaterial({ color: 0x00ffcc, wireframe: true });
          mesh = new THREE.Mesh(geom, mat);
        } else if (shape.type === 'star') {
          geom = new THREE.OctahedronGeometry(0.3);
          mat = new THREE.MeshBasicMaterial({ color: 0xffff33, wireframe: true });
          mesh = new THREE.Mesh(geom, mat);
        } else if (shape.type === 'heart') {
          geom = new THREE.IcosahedronGeometry(0.25, 1);
          mat = new THREE.MeshBasicMaterial({ color: 0xff2266, wireframe: true });
          mesh = new THREE.Mesh(geom, mat);
        } else {
          const treeSubGroup = new THREE.Group();
          makeBranch(treeSubGroup, new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0, 1, 0), 0.35, 0.03, 1);
          mesh = treeSubGroup;
        }

        mesh.name = shape.id;
        mesh.position.set(posX, posY, 0);
        mesh.scale.set(0, 0, 0);

        aiGroup.add(mesh);
        animatedAIObjects.push({
          mesh,
          type: shape.type,
          createTime: Date.now(),
        });
      });
    };

    // --- 6. 动画主循环 ---
    let animationFrameId: number;
    let prevInteractionMode = 'None';
    let ringScale = 0.1;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const time = Date.now() * 0.001;

      // 实时获取最新的 Props 值，无缝渲染，零重载开销
      const { 
        handsInteraction: handsInt, 
        currentScene: currScene, 
        season: currSeason, 
        aiShapes: currAiShapes 
      } = propsRef.current;

      const isCyberActive = handsInt.mode === 'Cyberpunk';
      const dynamicThemeColor = isCyberActive ? 0xff007f : 0x00e5ff;

      // 6.0 动态更新底座和星空粒子材质颜色
      gridHelper.material.color.setHex(dynamicThemeColor);
      particleMaterial.color.setHex(dynamicThemeColor);

      // 6.1 背景粒子自转和漂浮
      starParticles.rotation.y = time * 0.012;
      const posArr = particleGeometry.attributes.position.array as Float32Array;
      for (let i = 0; i < particleCount * 3; i += 3) {
        const speed = particleSpeeds[i / 3];
        posArr[i + 1] += Math.sin(time + i) * speed * 0.15;
      }
      particleGeometry.attributes.position.needsUpdate = true;

      // 6.2 切换场景的显示淡入淡出动画
      // 树场景
      const seasonLeafOpacity =
        currSeason === 'spring' ? 0.48 :
        currSeason === 'summer' ? 0.9 :
        currSeason === 'autumn' ? 0.78 :
        0.0;
      const seasonLeafColor =
        currSeason === 'spring' ? 0x66ff99 :
        currSeason === 'summer' ? 0x00ff66 :
        currSeason === 'autumn' ? 0xffaa22 :
        0x00ff88;

      leafMat.color.setHex(seasonLeafColor);
      leafMat.opacity = THREE.MathUtils.lerp(leafMat.opacity, currScene === 'tree' ? seasonLeafOpacity : 0.0, 0.08);
      blossomMat.opacity = THREE.MathUtils.lerp(blossomMat.opacity, currScene === 'tree' && currSeason === 'spring' ? 0.8 : 0.0, 0.08);
      sunRaysMat.opacity = THREE.MathUtils.lerp(sunRaysMat.opacity, currScene === 'tree' && currSeason === 'summer' ? 0.6 : 0.0, 0.08);
      bfMat.opacity = THREE.MathUtils.lerp(bfMat.opacity, currScene === 'tree' && currSeason === 'summer' ? 0.75 : 0.0, 0.08);
      
      treeGroup.visible = currScene === 'tree' || leafMat.opacity > 0.01;
      
      if (currScene === 'tree') {
        treeGroup.rotation.y = Math.sin(time * 0.2) * 0.08; 
        
        if (currSeason === 'spring') {
          blossomsGroup.children.forEach((b, index) => {
            b.position.y += Math.sin(time * 2 + index) * 0.002;
            b.rotation.x += 0.01;
            b.rotation.y += 0.01;
          });
        }
        
        if (currSeason === 'summer') {
          const sunPos = sunRaysGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < sunRaysCount * 3; i += 3) {
            sunPos[i + 1] += 0.005; 
            if (sunPos[i + 1] > 3) sunPos[i + 1] = -2;
          }
          sunRaysGeo.attributes.position.needsUpdate = true;

          butterflies.forEach((bf, index) => {
            bf.position.x += Math.sin(time * 1.5 + index) * 0.01;
            bf.position.y += Math.cos(time * 2.0 + index) * 0.01;
            bf.position.z += Math.sin(time * 0.8 + index) * 0.008;
            
            const bfPos = bf.geometry.attributes.position;
            const wingFactor = Math.sin(time * 18 + index) * 0.06;
            bfPos.setY(0, wingFactor); 
            bfPos.setY(3, wingFactor); 
            bfPos.needsUpdate = true;
          });
        }

        if (currSeason === 'autumn') {
          const leafPosArr = leafGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < leafCount * 3; i += 3) {
            leafPosArr[i] += leafVel[i];
            leafPosArr[i + 1] += leafVel[i + 1];
            leafPosArr[i + 2] += leafVel[i + 2];

            if (leafPosArr[i + 1] < -2.0) {
              leafPosArr[i] = (Math.random() - 0.5) * 1.4;
              leafPosArr[i + 1] = 0.3 + Math.random() * 0.8;
              leafPosArr[i + 2] = (Math.random() - 0.5) * 1.4;
            }
          }
          leafGeo.attributes.position.needsUpdate = true;
        }
      }

      // 星云场景
      starryMat.opacity = THREE.MathUtils.lerp(starryMat.opacity, currScene === 'starry' ? 0.75 : 0.0, 0.08);
      starryGroup.visible = starryMat.opacity > 0.01;
      if (starryGroup.visible) {
        starryGroup.rotation.y = time * 0.08;
        const starryPosArr = starryGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < starryCount; i++) {
          starryAngles[i] += starrySpeeds[i];
          const r = starryDistances[i];
          const theta = starryAngles[i];
          starryPosArr[i * 3] = Math.cos(theta) * r;
          starryPosArr[i * 3 + 2] = Math.sin(theta) * r;
        }
        starryGeo.attributes.position.needsUpdate = true;
      }

      // 城市夜景场景
      cityGroup.visible = currScene === 'city' || (buildingMeshes[0].material as THREE.LineBasicMaterial).opacity > 0.01;
      buildingMeshes.forEach((mesh, i) => {
        const mat = mesh.material as THREE.LineBasicMaterial;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, currScene === 'city' ? 0.6 : 0.0, 0.08);
        if (cityGroup.visible) {
          const offset = buildingOffsets[i];
          const baseH = buildingHeights[i];
          mesh.position.y = -2 + baseH / 2 + Math.sin(time * 0.8 + offset) * 0.15;
          mesh.rotation.y = time * 0.02 + offset * 0.1;
        }
      });

      // 海洋场景
      oceanMat.opacity = THREE.MathUtils.lerp(oceanMat.opacity, currScene === 'ocean' ? 0.5 : 0.0, 0.08);
      oceanGroup.visible = oceanMat.opacity > 0.01;
      if (oceanGroup.visible) {
        const posAttr = oceanGeom.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const z = posAttr.getY(i);
          const yVal = Math.sin(x * 0.5 + time * 1.5) * Math.cos(z * 0.5 + time * 1.2) * 0.22;
          posAttr.setZ(i, yVal);
        }
        posAttr.needsUpdate = true;
      }

      // 火山场景
      vConeMat.opacity = THREE.MathUtils.lerp(vConeMat.opacity, currScene === 'volcano' ? 0.55 : 0.0, 0.08);
      sparkMat.opacity = THREE.MathUtils.lerp(sparkMat.opacity, currScene === 'volcano' ? 0.85 : 0.0, 0.08);
      volcanoGroup.visible = vConeMat.opacity > 0.01;
      if (volcanoGroup.visible) {
        const sPosArr = sparkGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < sparkCount * 3; i += 3) {
          sPosArr[i] += sparkVels[i];
          sPosArr[i + 1] += sparkVels[i + 1];
          sPosArr[i + 2] += sparkVels[i + 2];
          sparkVels[i + 1] -= 0.0008; 

          if (sPosArr[i + 1] > 2.0 || sPosArr[i + 1] < -0.45) {
            sPosArr[i] = 0;
            sPosArr[i + 1] = -0.4;
            sPosArr[i + 2] = 0;
            sparkVels[i] = (Math.random() - 0.5) * 0.018;
            sparkVels[i + 1] = 0.025 + Math.random() * 0.035;
            sparkVels[i + 2] = (Math.random() - 0.5) * 0.018;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }

      // 贾维斯 HUD 场景
      const targetScifiOpacity = currScene === 'scifi' ? 0.65 : 0.0;
      const r1Mat = hudRing1.material as THREE.MeshBasicMaterial;
      const r2Mat = hudRing2.material as THREE.MeshBasicMaterial;
      const cxMat = crossX.material as THREE.LineBasicMaterial;
      const cyMat = crossY.material as THREE.LineBasicMaterial;

      r1Mat.opacity = THREE.MathUtils.lerp(r1Mat.opacity, targetScifiOpacity, 0.08);
      r2Mat.opacity = THREE.MathUtils.lerp(r2Mat.opacity, targetScifiOpacity, 0.08);
      cxMat.opacity = THREE.MathUtils.lerp(cxMat.opacity, targetScifiOpacity, 0.08);
      cyMat.opacity = THREE.MathUtils.lerp(cyMat.opacity, targetScifiOpacity, 0.08);
      
      scifiGroup.visible = r1Mat.opacity > 0.01;
      if (scifiGroup.visible) {
        hudRing1.rotation.z = time * 0.12;
        hudRing2.rotation.z = -time * 0.25;
        hudCrosshair.rotation.z = time * 0.05;
      }

      // 沙漠场景
      duneMat.opacity = THREE.MathUtils.lerp(duneMat.opacity, currScene === 'desert' ? 0.45 : 0.0, 0.08);
      sunMat.opacity = THREE.MathUtils.lerp(sunMat.opacity, currScene === 'desert' ? 0.75 : 0.0, 0.08);
      desertGroup.visible = duneMat.opacity > 0.01;
      if (desertGroup.visible) {
        const pulse = 1.0 + Math.sin(time * 3) * 0.06;
        digitalSun.scale.set(pulse, pulse, pulse);
        digitalSun.rotation.y = time * 0.1;
      }

      // 冰雪场景
      snowMat.opacity = THREE.MathUtils.lerp(snowMat.opacity, currScene === 'snow' || (currScene === 'tree' && currSeason === 'winter') ? 0.8 : 0.0, 0.08);
      matrixMat.opacity = THREE.MathUtils.lerp(matrixMat.opacity, currScene === 'snow' ? 0.6 : 0.0, 0.08);
      snowGroup.visible = snowMat.opacity > 0.01;
      if (snowGroup.visible) {
        const snowPosArr = snowGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < snowCount * 3; i += 3) {
          snowPosArr[i + 1] -= 0.014;
          snowPosArr[i] += Math.sin(time + i) * 0.004 + snowVels[i];
          if (snowPosArr[i + 1] < -2.0) {
            snowPosArr[i + 1] = 2.5 + Math.random() * 2.5;
            snowPosArr[i] = (Math.random() - 0.5) * 8;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
        quantumMatrix.rotation.y = time * 0.05;
      }

      // 星空自转颜色切换
      if (currScene === 'starry') {
        particleMaterial.color.setHex(0x3366ff); 
      } else if (currScene === 'volcano') {
        particleMaterial.color.setHex(0xff3300); 
      } else if (currScene === 'ocean') {
        particleMaterial.color.setHex(0x00aaff); 
      } else if (currScene === 'desert') {
        particleMaterial.color.setHex(0xffaa44); 
      } else if (currScene === 'scifi') {
        particleMaterial.color.setHex(0x00ffcc); 
      } else if (currScene === 'snow') {
        particleMaterial.color.setHex(0xffffff); 
      } else {
        particleMaterial.color.setHex(dynamicThemeColor);
      }


      // 6.3 双手互动特效状态机
      const mode = handsInt.mode;
      const leftPalm = handsInt.leftHand?.palmCenter;
      const rightPalm = handsInt.rightHand?.palmCenter;

      if (leftPalm && rightPalm) {
        const p1 = new THREE.Vector3((leftPalm.x - 0.5) * 6, -(leftPalm.y - 0.5) * 4, 0);
        const p2 = new THREE.Vector3((rightPalm.x - 0.5) * 6, -(rightPalm.y - 0.5) * 4, 0);
        const midPoint = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);

        // A. 蓝色全息粒子防御场 (EnergyField)
        if (mode === 'EnergyField') {
          energyShield.position.copy(midPoint);
          shieldRing.position.copy(midPoint);
          shieldRing.rotation.z = time * 2;
          
          shieldMat.opacity = THREE.MathUtils.lerp(shieldMat.opacity, 0.25, 0.1);
          shieldRingMat.opacity = THREE.MathUtils.lerp(shieldRingMat.opacity, 0.8, 0.1);

          const pulse = 1.0 + Math.sin(time * 6) * 0.03;
          energyShield.scale.set(pulse, pulse, pulse);
        }

        // B. 靠近聚能 (GatherEnergy)
        else if (mode === 'GatherEnergy') {
          gatherMat.opacity = THREE.MathUtils.lerp(gatherMat.opacity, 0.85, 0.1);
          gatherMat.color.setHex(0x00ffaa);

          const prox = Math.max(0.01, handsInt.distance);
          const coreScale = Math.min(2.5, 0.18 / prox);
          gatherCore.position.copy(midPoint);
          gatherCore.scale.set(coreScale, coreScale, coreScale);
          gatherCoreMat.opacity = THREE.MathUtils.lerp(gatherCoreMat.opacity, 0.8, 0.15);
          gatherCore.rotation.y += 0.05;
          gatherCore.rotation.z -= 0.03;
          
          const gPos = gatherGeo.attributes.position.array as Float32Array;
          const gOrig = gatherOrigins;
          for (let i = 0; i < gatherCount * 3; i += 3) {
            const currentP = new THREE.Vector3(gPos[i], gPos[i+1], gPos[i+2]);
            const targetP = midPoint;
            
            const dir = new THREE.Vector3().subVectors(targetP, currentP);
            const distToTarget = dir.length();

            if (distToTarget > 0.06) {
              dir.normalize().multiplyScalar(0.08);
              gPos[i] += dir.x;
              gPos[i + 1] += dir.y;
              gPos[i + 2] += dir.z;
            } else {
              if (gOrig) {
                gPos[i] = gOrig[i] + midPoint.x;
                gPos[i + 1] = gOrig[i + 1] + midPoint.y;
                gPos[i + 2] = gOrig[i + 2] + midPoint.z;
              }
            }
          }
          gatherGeo.attributes.position.needsUpdate = true;
        }

        // C. 双手拉开能量爆裂 (EnergyBlast)
        else if (mode === 'EnergyBlast') {
          if (prevInteractionMode !== 'EnergyBlast') {
            ringScale = 0.1;
            blastRing.position.copy(midPoint);
            ringMat.opacity = 0.95;
            blastRing.scale.set(ringScale, ringScale, ringScale);

            blastPartMat.opacity = 0.9;
            blastAge = 0;
            const bPos = blastPartGeo.attributes.position.array as Float32Array;
            for (let i = 0; i < blastPartCount * 3; i += 3) {
              bPos[i] = midPoint.x;
              bPos[i + 1] = midPoint.y;
              bPos[i + 2] = midPoint.z;

              const theta = Math.random() * Math.PI * 2;
              const phi = Math.acos((Math.random() * 2) - 1);
              const spd = 0.04 + Math.random() * 0.08;
              
              blastPartVels[i] = spd * Math.sin(phi) * Math.cos(theta);
              blastPartVels[i + 1] = spd * Math.sin(phi) * Math.sin(theta);
              blastPartVels[i + 2] = spd * Math.cos(phi);
            }
            blastPartGeo.attributes.position.needsUpdate = true;
          }

          ringScale += 0.16;
          ringMat.opacity -= 0.035;
          blastRing.scale.set(ringScale, ringScale, ringScale);

          const bPos = blastPartGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < blastPartCount * 3; i += 3) {
            bPos[i] += blastPartVels[i];
            bPos[i + 1] += blastPartVels[i + 1];
            bPos[i + 2] += blastPartVels[i + 2];
            blastPartVels[i] *= 0.92;
            blastPartVels[i + 1] *= 0.92;
            blastPartVels[i + 2] *= 0.92;
          }
          blastPartGeo.attributes.position.needsUpdate = true;
          blastPartMat.opacity = Math.max(0, 0.9 - (blastAge++ / 45));
        }

        // D. 传送门模式 (Portal)
        else if (mode === 'Portal') {
          portal.position.copy(midPoint);
          portalMat.opacity = 0.8;
          portal.rotation.z += 0.04;
          portal.rotation.y += 0.015;

          portalPartMat.opacity = 0.85;
          const pPos = portalPartGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < portalPartCount; i++) {
            portalPartAngles[i] += 0.06; 
            const angle = portalPartAngles[i];
            const r = portalPartRadii[i];
            
            pPos[i * 3] = midPoint.x + Math.cos(angle) * r;
            pPos[i * 3 + 1] = midPoint.y + Math.sin(angle) * r;
            pPos[i * 3 + 2] = midPoint.z + (Math.random() - 0.5) * 0.05;
          }
          portalPartGeo.attributes.position.needsUpdate = true;
        }

        if (mode !== 'EnergyField') {
          shieldMat.opacity = Math.max(0, shieldMat.opacity - 0.05);
          shieldRingMat.opacity = Math.max(0, shieldRingMat.opacity - 0.05);
        }
        if (mode !== 'GatherEnergy') {
          gatherMat.opacity = Math.max(0, gatherMat.opacity - 0.05);
          gatherCoreMat.opacity = Math.max(0, gatherCoreMat.opacity - 0.08);
        }
        if (mode !== 'EnergyBlast') {
          ringMat.opacity = Math.max(0, ringMat.opacity - 0.04);
          blastPartMat.opacity = Math.max(0, blastPartMat.opacity - 0.04);
        }
        if (mode !== 'Portal') {
          portalMat.opacity = Math.max(0, portalMat.opacity - 0.05);
          portalPartMat.opacity = Math.max(0, portalPartMat.opacity - 0.05);
        }
      } else {
        shieldMat.opacity = Math.max(0, shieldMat.opacity - 0.05);
        shieldRingMat.opacity = Math.max(0, shieldRingMat.opacity - 0.05);
        gatherMat.opacity = Math.max(0, gatherMat.opacity - 0.05);
        gatherCoreMat.opacity = Math.max(0, gatherCoreMat.opacity - 0.08);
        ringMat.opacity = Math.max(0, ringMat.opacity - 0.04);
        blastPartMat.opacity = Math.max(0, blastPartMat.opacity - 0.04);
        portalMat.opacity = Math.max(0, portalMat.opacity - 0.05);
        portalPartMat.opacity = Math.max(0, portalPartMat.opacity - 0.05);
      }

      prevInteractionMode = mode;

      // 6.4 AI 生成空间几何体的生长/自转动画
      syncAIShapes(currAiShapes);
      animatedAIObjects.forEach((animObj) => {
        const elapsed = Date.now() - animObj.createTime;
        const scaleVal = Math.min(1.0, elapsed / 500); 
        animObj.mesh.scale.set(scaleVal, scaleVal, scaleVal);

        if (animObj.type === 'circle') {
          animObj.mesh.children[0].rotation.y += 0.02;
          animObj.mesh.children[1].rotation.z -= 0.015;
        } else if (animObj.type === 'triangle') {
          animObj.mesh.rotation.y += 0.025;
        } else if (animObj.type === 'star') {
          animObj.mesh.rotation.x += 0.015;
          animObj.mesh.rotation.y += 0.02;
        } else if (animObj.type === 'heart') {
          animObj.mesh.rotation.y += 0.03;
          animObj.mesh.position.y += Math.sin(time * 3 + animObj.mesh.position.x) * 0.002;
        } else {
          animObj.mesh.rotation.y = Math.sin(time * 2) * 0.05;
        }
      });

      // 6.5 赛博朋克高频相机抖动
      if (handsInt.mode === 'Cyberpunk') {
        camera.position.x = (Math.random() - 0.5) * 0.04;
        camera.position.y = (Math.random() - 0.5) * 0.04;
      } else {
        camera.position.set(0, 0, 5);
      }

      renderer.render(scene, camera);
    };

    animate();

    // --- 7. 屏幕尺寸改变监听 ---
    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // --- 8. 销毁时清理 ---
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      
      gridHelper.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
      gatherGeo.dispose();
      gatherMat.dispose();
      gatherCoreGeo.dispose();
      gatherCoreMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      blastPartGeo.dispose();
      blastPartMat.dispose();
      portalGeo.dispose();
      portalMat.dispose();
      portalPartGeo.dispose();
      portalPartMat.dispose();
      shieldGeo.dispose();
      shieldMat.dispose();
      shieldRingGeo.dispose();
      shieldRingMat.dispose();
      
      leafGeo.dispose();
      leafMat.dispose();
      blossomGeo.dispose();
      blossomMat.dispose();
      sunRaysGeo.dispose();
      sunRaysMat.dispose();
      bfGeo.dispose();
      bfMat.dispose();
      starryGeo.dispose();
      starryMat.dispose();
      
      buildingMeshes.forEach(mesh => {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      });
      oceanGeom.dispose();
      oceanMat.dispose();
      vConeGeo.dispose();
      vConeMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      
      hudRing1.geometry.dispose();
      (hudRing1.material as THREE.Material).dispose();
      hudRing2.geometry.dispose();
      (hudRing2.material as THREE.Material).dispose();
      crossX.geometry.dispose();
      (crossX.material as THREE.Material).dispose();
      crossY.geometry.dispose();
      (crossY.material as THREE.Material).dispose();

      duneGeom.dispose();
      duneMat.dispose();
      sunGeo.dispose();
      sunMat.dispose();

      snowGeo.dispose();
      snowMat.opacity = 0;
      snowMat.dispose();
      matrixGeo.dispose();
      matrixMat.dispose();

      aiGroup.clear();
      scene.clear();
      renderer.dispose();
    };
  }, []); // 依赖项置空，代表仅挂载时初始化一次，规避死循环

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 5,
        pointerEvents: 'none',
      }}
    />
  );
};
