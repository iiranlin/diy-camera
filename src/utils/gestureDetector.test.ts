import { describe, it, expect } from 'vitest';
import {
  dist3D,
  dist2D,
  detectSingleHandGesture,
  detectHandsInteraction,
  classifyStrokeLocally
} from './gestureDetector';
import type { Landmark, HandData } from './gestureDetector';

// 辅助工具：生成一个完全握拳的 21 点手势坐标 (所有指尖靠近手掌中心)
function createFistLandmarks(): Landmark[] {
  const landmarks: Landmark[] = [];
  // 0 是手腕
  landmarks.push({ x: 0.5, y: 0.8, z: 0.0 });
  
  // 模拟各个手指。对于握拳，TIP 的距离较短，距离 WRIST 的距离小于 PIP
  for (let i = 0; i < 5; i++) {
    // MCP, PIP, DIP, TIP
    landmarks.push({ x: 0.5, y: 0.5, z: -0.05 }); // MCP
    landmarks.push({ x: 0.5, y: 0.6, z: -0.08 }); // PIP
    landmarks.push({ x: 0.5, y: 0.65, z: -0.09 }); // DIP
    landmarks.push({ x: 0.5, y: 0.7, z: -0.06 }); // TIP (弯曲回手掌，TIP 到 WRIST 距离比 PIP 到 WRIST 近)
  }
  return landmarks;
}

// 辅助工具：生成一个完全张开五指的坐标
function createOpenHandLandmarks(): Landmark[] {
  const landmarks: Landmark[] = [];
  // 0 是手腕在 0.5, 0.8
  landmarks.push({ x: 0.5, y: 0.8, z: 0.0 });
  
  // 拇指 (1-4)
  landmarks.push({ x: 0.4, y: 0.7, z: -0.01 }); // CMC
  landmarks.push({ x: 0.3, y: 0.65, z: -0.02 }); // MCP
  landmarks.push({ x: 0.25, y: 0.6, z: -0.03 }); // IP
  landmarks.push({ x: 0.2, y: 0.55, z: -0.04 }); // TIP (远离小指根部)

  // 食指 (5-8)，垂直向上伸直
  landmarks.push({ x: 0.45, y: 0.6, z: -0.02 }); // MCP
  landmarks.push({ x: 0.45, y: 0.5, z: -0.04 }); // PIP
  landmarks.push({ x: 0.45, y: 0.4, z: -0.06 }); // DIP
  landmarks.push({ x: 0.45, y: 0.3, z: -0.08 }); // TIP (TIP 到手腕距离为 0.5，PIP 到手腕距离为 0.3)

  // 中指 (9-12)
  landmarks.push({ x: 0.5, y: 0.58, z: -0.02 }); // MCP
  landmarks.push({ x: 0.5, y: 0.46, z: -0.04 }); // PIP
  landmarks.push({ x: 0.5, y: 0.36, z: -0.06 }); // DIP
  landmarks.push({ x: 0.5, y: 0.25, z: -0.08 }); // TIP

  // 无名指 (13-16)
  landmarks.push({ x: 0.55, y: 0.6, z: -0.02 }); // MCP
  landmarks.push({ x: 0.55, y: 0.5, z: -0.04 }); // PIP
  landmarks.push({ x: 0.55, y: 0.4, z: -0.06 }); // DIP
  landmarks.push({ x: 0.55, y: 0.32, z: -0.08 }); // TIP

  // 小指 (17-20)
  landmarks.push({ x: 0.6, y: 0.62, z: -0.02 }); // MCP
  landmarks.push({ x: 0.6, y: 0.54, z: -0.04 }); // PIP
  landmarks.push({ x: 0.6, y: 0.46, z: -0.06 }); // DIP
  landmarks.push({ x: 0.6, y: 0.38, z: -0.08 }); // TIP

  return landmarks;
}

// 辅助工具：生成竖起食指 (Point)，其余弯曲的坐标
function createPointLandmarks(): Landmark[] {
  const landmarks: Landmark[] = [];
  landmarks.push({ x: 0.5, y: 0.8, z: 0.0 }); // 0: wrist
  
  // 拇指 (弯曲)
  landmarks.push({ x: 0.45, y: 0.75, z: -0.01 });
  landmarks.push({ x: 0.43, y: 0.72, z: -0.02 });
  landmarks.push({ x: 0.44, y: 0.7, z: -0.03 });
  landmarks.push({ x: 0.45, y: 0.68, z: -0.04 });

  // 食指 (伸直，向上)
  landmarks.push({ x: 0.45, y: 0.6, z: -0.02 }); // MCP
  landmarks.push({ x: 0.45, y: 0.5, z: -0.04 }); // PIP
  landmarks.push({ x: 0.45, y: 0.4, z: -0.06 }); // DIP
  landmarks.push({ x: 0.45, y: 0.3, z: -0.08 }); // TIP

  // 中、无、小指均弯曲
  for (let i = 2; i < 5; i++) {
    landmarks.push({ x: 0.5 + i * 0.05, y: 0.6, z: -0.02 }); // MCP
    landmarks.push({ x: 0.5 + i * 0.05, y: 0.65, z: -0.03 }); // PIP
    landmarks.push({ x: 0.5 + i * 0.05, y: 0.68, z: -0.04 }); // DIP
    landmarks.push({ x: 0.5 + i * 0.05, y: 0.66, z: -0.03 }); // TIP (TIP 距离比 PIP 靠近手腕)
  }

  return landmarks;
}

describe('Gesture Detector', () => {
  it('应当正确计算两点间的 3D/2D 距离', () => {
    const p1 = { x: 0, y: 0, z: 0 };
    const p2 = { x: 3, y: 4, z: 12 };
    expect(dist3D(p1, p2)).toBe(13);
    expect(dist2D(p1, p2)).toBe(5);
  });

  it('应当能够识别张开手掌', () => {
    const landmarks = createOpenHandLandmarks();
    const result = detectSingleHandGesture(landmarks);
    expect(result.gesture).toBe('OpenHand');
  });

  it('应当能够识别握拳', () => {
    const landmarks = createFistLandmarks();
    const result = detectSingleHandGesture(landmarks);
    expect(result.gesture).toBe('Fist');
  });

  it('应当能够识别竖食指 (Point)', () => {
    const landmarks = createPointLandmarks();
    const result = detectSingleHandGesture(landmarks);
    expect(result.gesture).toBe('Point');
  });

  it('应当检测出双手交叉 (Cyberpunk)', () => {
    const leftHand: HandData = {
      label: 'Left',
      landmarks: createOpenHandLandmarks().map(p => ({ ...p, x: p.x + 0.3 })) // x中心在 0.8
    };
    const rightHand: HandData = {
      label: 'Right',
      landmarks: createOpenHandLandmarks().map(p => ({ ...p, x: p.x - 0.3 })) // x中心在 0.2
    };
    // 此时左手的 x (0.8) 大于右手的 x (0.2)，在镜像画面下说明双手交叉了
    const result = detectHandsInteraction([leftHand, rightHand]);
    expect(result.mode).toBe('Cyberpunk');
  });

  it('应当在聚能后检测出双手拉开的能量爆发', () => {
    const closeLeftHand: HandData = {
      label: 'Left',
      landmarks: createOpenHandLandmarks().map(p => ({ ...p, x: p.x - 0.04 }))
    };
    const closeRightHand: HandData = {
      label: 'Right',
      landmarks: createOpenHandLandmarks().map(p => ({ ...p, x: p.x + 0.04 }))
    };
    const gather = detectHandsInteraction([closeLeftHand, closeRightHand]);
    expect(gather.mode).toBe('GatherEnergy');

    const farLeftHand: HandData = {
      label: 'Left',
      landmarks: createOpenHandLandmarks().map(p => ({ ...p, x: p.x - 0.32 }))
    };
    const farRightHand: HandData = {
      label: 'Right',
      landmarks: createOpenHandLandmarks().map(p => ({ ...p, x: p.x + 0.32 }))
    };
    const blast = detectHandsInteraction([farLeftHand, farRightHand], gather.mode);
    expect(blast.mode).toBe('EnergyBlast');
  });

  it('应当能够识别本地手绘圆形为 circle', () => {
    const points: { x: number; y: number }[] = [];
    const steps = 30;
    const cx = 0.5;
    const cy = 0.5;
    const r = 0.2;
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      points.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
      });
    }
    const shape = classifyStrokeLocally(points);
    expect(shape).toBe('circle');
  });

  it('应当能够识别高窄图形为 tree', () => {
    const points: { x: number; y: number }[] = [
      { x: 0.5, y: 0.9 },
      { x: 0.5, y: 0.7 },
      { x: 0.45, y: 0.6 },
      { x: 0.55, y: 0.6 },
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.3 },
    ];
    const shape = classifyStrokeLocally(points);
    expect(shape).toBe('tree');
  });

  it('应当能够识别质心偏下的封闭图形为 triangle', () => {
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const t = i / 10;
      points.push({ x: 0.5 * (1 - t) + 0.2 * t, y: 0.2 * (1 - t) + 0.8 * t });
    }
    for (let i = 0; i < 10; i++) {
      const t = i / 10;
      points.push({ x: 0.2 * (1 - t) + 0.8 * t, y: 0.8 });
    }
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      points.push({ x: 0.8 * (1 - t) + 0.5 * t, y: 0.8 * (1 - t) + 0.2 * t });
    }
    const shape = classifyStrokeLocally(points);
    expect(shape).toBe('triangle');
  });

  it('应当能够识别心形图形为 heart', () => {
    const points: { x: number; y: number }[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const xVal = 16 * Math.pow(Math.sin(t), 3);
      const yVal = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      points.push({
        x: 0.5 + (xVal / 32) * 0.3,
        y: 0.5 - (yVal / 32) * 0.3,
      });
    }
    const shape = classifyStrokeLocally(points);
    expect(shape).toBe('heart');
  });
});
