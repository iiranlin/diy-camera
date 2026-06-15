export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export type GestureType = 'Fist' | 'OpenHand' | 'Point' | 'PointForward' | 'OK' | 'Unknown';

export interface HandData {
  label: 'Left' | 'Right';
  landmarks: Landmark[];
}

export interface HandPoseResult {
  label: 'Left' | 'Right';
  gesture: GestureType;
  isExtended: boolean[]; // [Thumb, Index, Middle, Ring, Pinky]
  palmCenter: Landmark;
  palmSize: number;
  landmarks: Landmark[];
}

export interface HandsInteractionResult {
  mode: 'None' | 'EnergyField' | 'GatherEnergy' | 'EnergyBlast' | 'Portal' | 'Cyberpunk';
  distance: number;
  leftHand?: HandPoseResult;
  rightHand?: HandPoseResult;
}

// 辅助函数：计算两点间的 3D 距离
export function dist3D(p1: Landmark, p2: Landmark): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  const dz = p1.z - p2.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// 辅助函数：计算两点间的 2D 距离
export function dist2D(p1: Landmark, p2: Landmark): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// 判定单根手指是否伸直
export function isFingerExtended(
  fingerIndex: number, // 0: Thumb, 1: Index, 2: Middle, 3: Ring, 4: Pinky
  landmarks: Landmark[]
): boolean {
  const wrist = landmarks[0];

  if (fingerIndex === 0) {
    // 大拇指判定：大拇指尖 (4) 到小指根部 (17) 的距离
    // 大拇指张开时，指尖远离手掌外侧；弯曲时贴向掌心
    const thumbTip = landmarks[4];
    const thumbIP = landmarks[3];
    const pinkyMCP = landmarks[17];
    return dist3D(thumbTip, pinkyMCP) > dist3D(thumbIP, pinkyMCP);
  }

  // 其他手指判定 (1: Index, 2: Middle, 3: Ring, 4: Pinky)
  // 关键点映射：
  // 食指: TIP=8, PIP=6 (fingerIndex=1)
  // 中指: TIP=12, PIP=10 (fingerIndex=2)
  // 无名指: TIP=16, PIP=14 (fingerIndex=3)
  // 小指: TIP=20, PIP=18 (fingerIndex=4)
  const tipIdx = fingerIndex * 4 + 4;
  const pipIdx = fingerIndex * 4 + 2;

  const tip = landmarks[tipIdx];
  const pip = landmarks[pipIdx];

  // 伸直状态下，指尖到手腕的距离明显大于 PIP 节点到手腕的距离
  return dist3D(tip, wrist) > dist3D(pip, wrist);
}

// 识别单手手势
export function detectSingleHandGesture(landmarks: Landmark[]): {
  gesture: GestureType;
  isExtended: boolean[];
  palmCenter: Landmark;
  palmSize: number;
  landmarks: Landmark[];
} {
  const wrist = landmarks[0];
  const indexMCP = landmarks[5];
  const pinkyMCP = landmarks[17];

  // 用食指根部到小指根部的 2D 距离作为手掌宽度的参考（Palm Size）
  const palmSizeVal = dist2D(indexMCP, pinkyMCP);

  // 计算 5 根手指的伸缩状态
  const isExtended = [
    isFingerExtended(0, landmarks), // Thumb
    isFingerExtended(1, landmarks), // Index
    isFingerExtended(2, landmarks), // Middle
    isFingerExtended(3, landmarks), // Ring
    isFingerExtended(4, landmarks), // Pinky
  ];

  const [thumbOut, indexOut, middleOut, ringOut, pinkyOut] = isExtended;

  // 计算手掌中心 (用 WRIST, INDEX_MCP, PINKY_MCP 三者的均值)
  const palmCenter: Landmark = {
    x: (wrist.x + indexMCP.x + pinkyMCP.x) / 3,
    y: (wrist.y + indexMCP.y + pinkyMCP.y) / 3,
    z: (wrist.z + indexMCP.z + pinkyMCP.z) / 3,
  };

  let gesture: GestureType = 'Unknown';

  // 1. 张开五指 (Open Hand): 拇、食、中、无、小五指全伸直
  if (thumbOut && indexOut && middleOut && ringOut && pinkyOut) {
    gesture = 'OpenHand';
  }
  // 2. 握拳 (Fist): 四个主要手指全弯曲
  else if (!indexOut && !middleOut && !ringOut && !pinkyOut) {
    gesture = 'Fist';
  }
  // 3. OK手势: 拇指与食指捏合，且中、无、小指保持伸直
  else if (middleOut && ringOut && pinkyOut && !indexOut) {
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    // 捏合状态下，大拇指尖和食指尖非常接近
    if (dist3D(thumbTip, indexTip) / palmSizeVal < 0.25) {
      gesture = 'OK';
    } else {
      gesture = 'Unknown';
    }
  }
  // 4. 食指相关手势 (食指伸直，中、无、小指弯曲)
  else if (indexOut && !middleOut && !ringOut && !pinkyOut) {
    const indexTip = landmarks[8];
    const indexMCPJoint = landmarks[5];

    // 食指指向摄像头 (PointForward / Draw): 食指发生了透视收缩，并且指尖更靠近摄像头 (z值更小)
    const ratio2D = dist2D(indexTip, indexMCPJoint) / palmSizeVal;
    const zDiff = indexTip.z - indexMCPJoint.z;

    // 当食指投影长度很短 (即指向屏幕方向)，且 Z 轴深度更靠近摄像头
    if (ratio2D < 0.45 && zDiff < -0.02) {
      gesture = 'PointForward';
    } else {
      gesture = 'Point';
    }
  }

  return {
    gesture,
    isExtended,
    palmCenter,
    palmSize: palmSizeVal,
    landmarks,
  };
}

// 识别双手互动状态
export function detectHandsInteraction(
  hands: HandData[],
  prevMode: 'None' | 'EnergyField' | 'GatherEnergy' | 'EnergyBlast' | 'Portal' | 'Cyberpunk' = 'None'
): HandsInteractionResult {
  if (hands.length < 2) {
    return { mode: 'None', distance: 0 };
  }

  // 解析左手和右手
  const leftHandData = hands.find((h) => h.label === 'Left');
  const rightHandData = hands.find((h) => h.label === 'Right');

  if (!leftHandData || !rightHandData) {
    return { mode: 'None', distance: 0 };
  }

  const leftPose = detectSingleHandGesture(leftHandData.landmarks);
  const rightPose = detectSingleHandGesture(rightHandData.landmarks);

  const leftRes: HandPoseResult = { label: 'Left', ...leftPose };
  const rightRes: HandPoseResult = { label: 'Right', ...rightPose };

  // 计算双手掌心之间的 3D 距离
  const dist = dist3D(leftPose.palmCenter, rightPose.palmCenter);

  let mode: HandsInteractionResult['mode'] = 'None';

  // 1. 双手交叉 (Cyberpunk Mode): 镜像下左手掌心的 x 大于右手掌心的 x (实际上发生了交叉)，或者掌心极度贴合且手腕交叉
  // 为简单起见，我们检测左手中心.x > 右手中心.x + 0.05 (在镜像中，正常情况下左手在屏幕左边即x较小，右手在右边即x较大。一旦左.x > 右.x，即为交叉)
  if (leftPose.palmCenter.x > rightPose.palmCenter.x) {
    mode = 'Cyberpunk';
  }
  // 2. 双手画圆 (Portal): 两手都为食指伸直 (Point)，且指尖的 Y 坐标极度接近，且双手进行圆周环绕。
  // 为了鲁棒性，只要双手同时做 Point 手势且处于特定区域，或者我们可以判定：双手做 Point 手势，且都在画圈。
  // 这里简化检测：双手均为 Point 手势，且双手距离在 0.25 到 0.45 之间。
  else if (leftPose.gesture === 'Point' && rightPose.gesture === 'Point' && dist > 0.2 && dist < 0.45) {
    mode = 'Portal';
  }
  // 3. 双手靠近 (Gather Energy): 双手间距极近 (3D 距离小于 0.18)
  else if (dist < 0.18) {
    mode = 'GatherEnergy';
  }
  // 4. 双手拉开 (Energy Blast): 之前处于聚能状态 (GatherEnergy)，且当前间距迅速拉开 (当前距离大于 0.38 且与上一帧的差值较大)
  else if ((prevMode === 'GatherEnergy' || prevMode === 'EnergyBlast') && dist > 0.38) {
    mode = 'EnergyBlast';
  }
  // 5. 双手张开 (Energy Field): 两手都是张开状态，且距离大于 0.4
  else if (leftPose.gesture === 'OpenHand' && rightPose.gesture === 'OpenHand' && dist > 0.4) {
    mode = 'EnergyField';
  }

  return {
    mode,
    distance: dist,
    leftHand: leftRes,
    rightHand: rightRes,
  };
}


// 精简实用的挥手检测函数 (直接由 React 端传入历史序列进行检测)
export function detectSwipeRight(
  history: { x: number; y: number; timestamp: number }[]
): boolean {
  if (history.length < 5) return false;

  const now = Date.now();
  // 只看 400ms 内的数据
  const recentPoints = history.filter((p) => now - p.timestamp <= 400);
  if (recentPoints.length < 4) return false;

  const start = recentPoints[0];
  const end = recentPoints[recentPoints.length - 1];

  const dx = end.x - start.x; // 从左往右为正
  const dy = Math.abs(end.y - start.y);

  // 必须满足：X位移明显为正 (即从左向右挥)，且Y位移不能过大 (即比较水平的挥手)
  if (dx > 0.18 && dy < 0.12) {
    return true;
  }
  return false;
}

export function classifyStrokeLocally(
  points: { x: number; y: number }[]
): 'circle' | 'triangle' | 'heart' | 'star' | 'tree' | 'unknown' {
  if (points.length < 5) return 'unknown';

  // 1. 计算 Bounding Box
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  points.forEach((p) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  });

  const W = maxX - minX;
  const H = maxY - minY;
  if (W < 0.01 || H < 0.01) return 'unknown';

  const boxCenter = { x: minX + W / 2, y: minY + H / 2 };

  // 2. 质心 (Centroid)
  let sumX = 0, sumY = 0;
  points.forEach((p) => {
    sumX += p.x;
    sumY += p.y;
  });
  const centroid = { x: sumX / points.length, y: sumY / points.length };

  // 3. 计算路径总长度及首尾封闭性
  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    totalLength += Math.sqrt(dx * dx + dy * dy);
  }
  if (totalLength < 0.01) return 'unknown';

  const startPt = points[0];
  const endPt = points[points.length - 1];
  const startEndDx = endPt.x - startPt.x;
  const startEndDy = endPt.y - startPt.y;
  const startEndDist = Math.sqrt(startEndDx * startEndDx + startEndDy * startEndDy);
  const closeRatio = startEndDist / totalLength;
  const isClosed = closeRatio < 0.35; // 封闭性好

  // 4. 计算拐角（锐角转弯数）
  let sharpCorners = 0;
  const step = Math.max(1, Math.floor(points.length / 12));
  for (let i = step; i < points.length - step; i += step) {
    const pPrev = points[i - step];
    const pCurr = points[i];
    const pNext = points[i + step];

    const v1 = { x: pCurr.x - pPrev.x, y: pCurr.y - pPrev.y };
    const v2 = { x: pNext.x - pCurr.x, y: pNext.y - pCurr.y };

    const len1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
    const len2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);

    if (len1 > 0.001 && len2 > 0.001) {
      const cosTheta = (v1.x * v2.x + v1.y * v2.y) / (len1 * len2);
      if (cosTheta < 0.3) {
        sharpCorners++;
      }
    }
  }

  // 5. 树判断：高窄型，长宽比 W/H < 0.75
  if (W / H < 0.75) {
    return 'tree';
  }

  // 6. 其他图形分析
  // A. 太阳/圆 (circle)：封闭，长宽比适中，到质心距离的方差很小，且拐弯处平滑，且质心接近几何中心
  if (isClosed && W / H >= 0.7 && W / H <= 1.45 && Math.abs(centroid.y - boxCenter.y) < H * 0.04 && Math.abs(centroid.x - boxCenter.x) < W * 0.04) {
    let sumDist = 0;
    const dists: number[] = [];
    points.forEach((p) => {
      const dx = p.x - centroid.x;
      const dy = p.y - centroid.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      sumDist += d;
      dists.push(d);
    });
    const avgDist = sumDist / points.length;
    let sumSqDiff = 0;
    dists.forEach((d) => {
      sumSqDiff += (d - avgDist) * (d - avgDist);
    });
    const stdDev = Math.sqrt(sumSqDiff / points.length);
    const varianceRatio = stdDev / avgDist;

    if (varianceRatio < 0.18 && sharpCorners <= 2) {
      return 'circle';
    }
  }

  // B. 三角形 (triangle)：封闭，且质心明显偏下（Canvas Y坐标大）
  if (isClosed && centroid.y > boxCenter.y + H * 0.03) {
    return 'triangle';
  }

  // C. 爱心 (heart)：封闭，且质心稍微偏上，并且在中轴线顶部有内凹
  if (isClosed && centroid.y < boxCenter.y) {
    const midRangeMin = boxCenter.x - W * 0.15;
    const midRangeMax = boxCenter.x + W * 0.15;
    let midTopY = Infinity;
    let sideTopY = Infinity;

    points.forEach((p) => {
      if (p.x >= midRangeMin && p.x <= midRangeMax) {
        if (p.y < midTopY) midTopY = p.y;
      } else {
        if (p.y < sideTopY) sideTopY = p.y;
      }
    });

    if (midTopY > sideTopY + H * 0.02) {
      return 'heart';
    }
  }

  // D. 五角星 (star)：封闭，如果没有被其他规则吃掉，则作为兜底星体
  if (isClosed) {
    return 'star';
  }

  return 'unknown';
}
