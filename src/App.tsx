import { useState, useRef, useCallback, useEffect } from 'react';
import { CameraHandTracker } from './components/CameraHandTracker';
import { MagicCanvas } from './components/MagicCanvas';
import type { Stroke, CompletedShape } from './components/MagicCanvas';
import { ThreeEffects } from './components/ThreeEffects';
import { classifyStrokeLocally } from './utils/gestureDetector';
import type { GestureType, HandsInteractionResult } from './utils/gestureDetector';
import { 
  Trash2, 
  Download, 
  Cpu,
  Video, 
  Compass,
  HelpCircle,
  X,
  Hand,
  Sparkles,
  Wand2
} from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface AIShape {
  id: string;
  type: 'circle' | 'triangle' | 'heart' | 'star' | 'tree';
  x: number;
  y: number;
}

type Season = 'dormant' | 'spring' | 'summer' | 'autumn' | 'winter';
type DrawingMode = 'idle' | 'armed' | 'drawing';

// 8个预设维度空间场景
const SCENES = [
  { id: 'tree', label: '全息四季科技树', badge: 'Interactive 3D' },
  { id: 'starry', label: '赛博深空星云', badge: 'WebGL Nebula' },
  { id: 'city', label: '虚拟城市夜景', badge: 'Scifi City' },
  { id: 'ocean', label: '全息亚特兰蒂斯', badge: 'Fluid Ocean' },
  { id: 'volcano', label: '全息熔岩地壳', badge: 'Particle Fire' },
  { id: 'scifi', label: '钢铁侠贾维斯HUD', badge: 'Jarvis Space' },
  { id: 'desert', label: '霓虹沙漠绿洲', badge: 'Desert Horizon' },
  { id: 'snow', label: '冰雪量子矩阵', badge: 'Snow Matrix' },
];

const SHAPE_LABELS: Record<AIShape['type'], string> = {
  circle: '太阳/圆',
  triangle: '山脉',
  heart: '爱心',
  star: '发光星体',
  tree: '全息树木',
};

const SEASON_LABELS: Record<Season, string> = {
  dormant: '光秃初始',
  spring: '春天',
  summer: '夏天',
  autumn: '秋天',
  winter: '冬天',
};

const FINGER_SEASON_MAP: Record<number, Exclude<Season, 'dormant'>> = {
  1: 'spring',
  2: 'summer',
  3: 'autumn',
  4: 'winter',
};

const INTERACTION_LABELS: Record<HandsInteractionResult['mode'], string> = {
  None: 'MATRIX STANDBY',
  EnergyField: 'ENERGY SHIELD / 防护罩模式',
  GatherEnergy: 'GATHER ENERGY / 聚能核心',
  EnergyBlast: 'ENERGY BLAST / 能量释放',
  Portal: 'WARP PORTAL / 全息传送门',
  Cyberpunk: 'FUTURE CYBERPUNK / 未来赛博模式',
};

const HELP_SECTIONS = [
  {
    title: '基础绘图',
    icon: Hand,
    items: [
      { gesture: '竖起食指', action: '进入悬停/绘画预备状态', status: '已支持' },
      { gesture: '食指指向摄像头', action: '开始绘制发光轨迹', status: '已支持' },
      { gesture: '握拳', action: '停止绘制并触发本地图形识别', status: '已支持' },
      { gesture: '张开五指', action: '清空画布与空间物体', status: '已支持' },
      { gesture: 'OK 手势', action: '保存 2D PNG 与合成截图', status: '已支持' },
    ],
  },
  {
    title: '场景魔法',
    icon: Sparkles,
    items: [
      { gesture: '竖起 1 根手指', action: '树场景切换为春天', status: '已支持' },
      { gesture: '竖起 2 根手指', action: '树场景切换为夏天', status: '已支持' },
      { gesture: '竖起 3 根手指', action: '树场景切换为秋天', status: '已支持' },
      { gesture: '竖起 4 根手指', action: '树场景切换为冬天', status: '已支持' },
      { gesture: '点击左侧场景库', action: '切换星空、城市、海洋、火山、科幻城市等空间', status: '已支持' },
    ],
  },
  {
    title: '双手科技特效',
    icon: Wand2,
    items: [
      { gesture: '双手张开', action: '启动蓝色全息能量场', status: '已支持' },
      { gesture: '双手靠近', action: '粒子向中心聚集形成聚能核心', status: '已支持' },
      { gesture: '聚能后双手拉开', action: '触发环形能量爆发', status: '已支持' },
      { gesture: '双手同时竖起食指', action: '生成动态科技传送门', status: '已支持' },
      { gesture: '双手交叉', action: '切换未来赛博朋克模式', status: '已支持' },
    ],
  },
  {
    title: 'AI 图形识别',
    icon: Cpu,
    items: [
      { gesture: '空中画圆', action: '识别为太阳/圆并生成 3D 发光体', status: '本地识别' },
      { gesture: '空中画三角形', action: '识别为山峰', status: '本地识别' },
      { gesture: '空中画爱心', action: '识别为爱心粒子', status: '本地识别' },
      { gesture: '空中画星星', action: '识别为发光星体', status: '本地识别' },
      { gesture: '空中画树', action: '自动生成 3D 全息树木', status: '本地识别' },
    ],
  },
];

export default function App() {
  // 场景与季度状态
  const [currentScene, setCurrentScene] = useState('tree');
  const [season, setSeason] = useState<Season>('dormant');

  // 画布与画笔状态
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [brushColor, setBrushColor] = useState('#00e5ff'); // 默认全息青
  const [brushWidth] = useState(8);

  // 补全后的 2D 科技图形列表
  const [completedShapes, setCompletedShapes] = useState<CompletedShape[]>([]);

  // 追踪状态
  const [handsInteraction, setHandsInteraction] = useState<HandsInteractionResult>({
    mode: 'None',
    distance: 0,
  });
  const [latency, setLatency] = useState(0);
  const [fps, setFps] = useState(30);

  // 准星光标位置
  const [cursorPos, setCursorPos] = useState<Point | null>(null);
  const [activeGesture, setActiveGesture] = useState<GestureType>('Unknown');
  const [drawingMode, setDrawingMode] = useState<DrawingMode>('idle');
  const [showHelp, setShowHelp] = useState(false);

  // AI 识别出的 3D 图形列表
  const [aiShapes, setAiShapes] = useState<AIShape[]>([]);
  const [recognitionLogs, setRecognitionLogs] = useState<string[]>(['[COGNITIVE FEED: 本地 AI 空间识别已就绪] 请摆出手势进行绘图和魔法交互。']);

  // 随机生成的全息背景十六进制数据（贾维斯HUD氛围感）
  const [hologramData, setHologramData] = useState<string>('0x7F 0x3E 0x1A 0xF2');

  // 手势状态防抖记录
  const currentStrokeRef = useRef<Point[]>([]);
  const activeGestureRef = useRef<GestureType>('Unknown');
  const drawingModeRef = useRef<DrawingMode>('idle');
  const strokesRef = useRef<Stroke[]>([]);
  const completedShapesRef = useRef<CompletedShape[]>([]);
  const aiShapesRef = useRef<AIShape[]>([]);
  const lastGestureRef = useRef<GestureType>('Unknown');
  const lastDrawPointRef = useRef<Point | null>(null);
  const lastHudPublishRef = useRef(0);
  const lastCursorPublishRef = useRef(0);
  const lastPublishedInteractionModeRef = useRef<HandsInteractionResult['mode']>('None');
  const lastSeasonGestureRef = useRef<{ count: number; timestamp: number }>({ count: 0, timestamp: 0 });

  useEffect(() => {
    strokesRef.current = strokes;
  }, [strokes]);

  useEffect(() => {
    completedShapesRef.current = completedShapes;
  }, [completedShapes]);

  useEffect(() => {
    aiShapesRef.current = aiShapes;
  }, [aiShapes]);

  // 模拟雷达数据高频刷新
  useEffect(() => {
    const timer = setInterval(() => {
      const hexVals = Array.from({ length: 4 }, () => 
        '0x' + Math.floor(Math.random() * 256).toString(16).toUpperCase().padStart(2, '0')
      ).join(' ');
      setHologramData(hexVals);
    }, 800);
    return () => clearInterval(timer);
  }, []);

  const pushLog = useCallback((message: string) => {
    setRecognitionLogs((prev) => [message, ...prev].slice(0, 12));
  }, []);

  const getStrokeCenter = (points: Point[]) => {
    const sum = points.reduce(
      (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
      { x: 0, y: 0 }
    );
    return { x: sum.x / points.length, y: sum.y / points.length };
  };

  const addRecognizedShape = useCallback((shapeType: AIShape['type'], points: Point[], shapeId: string) => {
    const center = getStrokeCenter(points);
    const newShape: AIShape = {
      id: shapeId,
      type: shapeType,
      x: center.x,
      y: center.y,
    };
    const newCompleted: CompletedShape = {
      id: shapeId,
      type: shapeType,
      x: center.x,
      y: center.y,
      color: brushColor,
      createdAt: Date.now(),
    };

    setAiShapes((prev) => [...prev, newShape]);
    setCompletedShapes((prev) => [...prev, newCompleted]);

    window.setTimeout(() => {
      setCompletedShapes((prev) => prev.filter((shape) => shape.id !== shapeId));
    }, 1500);

    pushLog(`[LOCAL AI SUCCESS: 识别为 ${SHAPE_LABELS[shapeType]}，已生成空间补全物体]`);
  }, [brushColor, pushLog]);

  const finalizeCurrentStroke = useCallback(() => {
    const strokePoints = currentStrokeRef.current;
    if (strokePoints.length <= 5) {
      currentStrokeRef.current = [];
      setCurrentStroke([]);
      return;
    }

    const shapeId = `shape_${Date.now()}`;
    const newStroke: Stroke = {
      points: [...strokePoints],
      color: brushColor,
      width: brushWidth,
      fadeStartTime: Date.now(),
    };

    setStrokes((prev) => [...prev, newStroke]);

    window.setTimeout(() => {
      setStrokes((prev) => prev.filter((stroke) => stroke !== newStroke));
    }, 1000);

    const localShape = classifyStrokeLocally(strokePoints);
    if (localShape !== 'unknown') {
      addRecognizedShape(localShape, strokePoints, shapeId);
    } else {
      pushLog('[LOCAL AI INFO: 轨迹未匹配预设图形，本地识别占位模式保持待命]');
    }

    currentStrokeRef.current = [];
    lastDrawPointRef.current = null;
    setCurrentStroke([]);
  }, [addRecognizedShape, brushColor, brushWidth, pushLog]);

  const downloadDataUrl = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  };

  const handleSaveWork = useCallback(() => {
    const timestamp = Date.now();
    const magicCanvas = document.querySelector<HTMLCanvasElement>('.magic-canvas-layer');
    const webglCanvas = document.querySelector<HTMLCanvasElement>('.three-effects-canvas');

    try {
      if (magicCanvas) {
        downloadDataUrl(magicCanvas.toDataURL('image/png'), `spatial-canvas-2d-${timestamp}.png`);
      }

      if (magicCanvas && webglCanvas) {
        const composite = document.createElement('canvas');
        composite.width = magicCanvas.width || webglCanvas.width;
        composite.height = magicCanvas.height || webglCanvas.height;
        const ctx = composite.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#020710';
          ctx.fillRect(0, 0, composite.width, composite.height);
          ctx.save();
          ctx.translate(composite.width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(webglCanvas, 0, 0, composite.width, composite.height);
          ctx.drawImage(magicCanvas, 0, 0, composite.width, composite.height);
          ctx.restore();
          downloadDataUrl(composite.toDataURL('image/png'), `spatial-canvas-composite-${timestamp}.png`);
        }
      }

      pushLog('[SYSTEM: 已保存 2D 画布 PNG 与 WebGL 合成截图]');
    } catch (error) {
      console.error('保存失败: ', error);
      pushLog('[SYSTEM ERROR: 浏览器阻止截图导出，请检查 WebGL 或摄像头权限]');
    }
  }, [pushLog]);

  const applyFingerSeason = useCallback((count: number) => {
    const nextSeason = FINGER_SEASON_MAP[count];
    if (!nextSeason) return;

    setSeason((prev) => {
      if (prev === nextSeason) return prev;
      pushLog(`[MAGIC TRIGGER: ${count} 根手指选择 ${SEASON_LABELS[nextSeason]}]`);
      return nextSeason;
    });
  }, [pushLog]);

  const smoothDrawPoint = (point: Point): Point => {
    const previous = lastDrawPointRef.current;
    if (!previous) {
      lastDrawPointRef.current = point;
      return point;
    }
    const smoothed = {
      x: previous.x * 0.65 + point.x * 0.35,
      y: previous.y * 0.65 + point.y * 0.35,
    };
    lastDrawPointRef.current = smoothed;
    return smoothed;
  };

  // 手势追踪数据更新回调
  const handleTrackerUpdate = useCallback((data: {
    handsInteraction: HandsInteractionResult;
    latency: number;
    fps: number;
  }) => {
    const nowMs = performance.now();
    const shouldPublishHud =
      nowMs - lastHudPublishRef.current > 85 ||
      data.handsInteraction.mode !== lastPublishedInteractionModeRef.current;

    if (shouldPublishHud) {
      lastHudPublishRef.current = nowMs;
      lastPublishedInteractionModeRef.current = data.handsInteraction.mode;
      setHandsInteraction(data.handsInteraction);
      setLatency(data.latency);
      setFps(data.fps);
    }

    const activeHand = data.handsInteraction.rightHand || data.handsInteraction.leftHand;
    
    if (!activeHand) {
      setCursorPos(null);
      if (activeGestureRef.current !== 'Unknown') {
        activeGestureRef.current = 'Unknown';
        setActiveGesture('Unknown');
      }
      if (drawingModeRef.current !== 'idle') {
        drawingModeRef.current = 'idle';
        setDrawingMode('idle');
      }
      lastGestureRef.current = 'Unknown';
      lastDrawPointRef.current = null;
      return;
    }

    const gesture = activeHand.gesture;
    const landmarks = activeHand.landmarks;
    const previousGesture = lastGestureRef.current;
    const mainFingerCount = activeHand.isExtended.slice(1).filter(Boolean).length;
    if (activeGestureRef.current !== gesture) {
      activeGestureRef.current = gesture;
      setActiveGesture(gesture);
    }

    if (currentScene === 'tree' && mainFingerCount >= 1 && mainFingerCount <= 4 && gesture !== 'PointForward') {
      const lastSeasonGesture = lastSeasonGestureRef.current;
      if (lastSeasonGesture.count !== mainFingerCount || nowMs - lastSeasonGesture.timestamp > 700) {
        lastSeasonGestureRef.current = { count: mainFingerCount, timestamp: nowMs };
        applyFingerSeason(mainFingerCount);
      }
    }

    // 食指尖的 2D 归一化坐标作为准星坐标 (index 8)
    const indexTip = landmarks[8];
    if (indexTip && nowMs - lastCursorPublishRef.current > 32) {
      lastCursorPublishRef.current = nowMs;
      setCursorPos({ x: indexTip.x, y: indexTip.y });
    }

    if (gesture === 'Point') {
      if (drawingModeRef.current !== 'armed') {
        drawingModeRef.current = 'armed';
        setDrawingMode('armed');
      }
    }

    // A. 绘图模式：食指指向摄像头 (PointForward) 开始绘制
    if (gesture === 'PointForward' && indexTip) {
      if (drawingModeRef.current !== 'drawing') {
        drawingModeRef.current = 'drawing';
        setDrawingMode('drawing');
      }
      const point = smoothDrawPoint({ x: indexTip.x, y: indexTip.y });
      currentStrokeRef.current.push(point);
    }
    
    // B. 停止绘制：从 PointForward 变为 Fist (握拳)
    if (gesture === 'Fist' && previousGesture === 'PointForward') {
      finalizeCurrentStroke();
      if (drawingModeRef.current !== 'idle') {
        drawingModeRef.current = 'idle';
        setDrawingMode('idle');
      }
    }

    // C. 张开手掌 (OpenHand)：清空画板/空间物 + 挥手换季
    if (gesture === 'OpenHand') {
      if (
        previousGesture !== 'OpenHand' &&
        (strokesRef.current.length > 0 || aiShapesRef.current.length > 0 || completedShapesRef.current.length > 0 || currentStrokeRef.current.length > 0)
      ) {
        setStrokes([]);
        setAiShapes([]);
        setCompletedShapes([]);
        setCurrentStroke([]);
        currentStrokeRef.current = [];
        lastDrawPointRef.current = null;
        pushLog('[SYSTEM: 张开五指，空间画布已清空]');
      }

    }

    // D. OK手势 (OK)：保存当前画布为 PNG
    if (gesture === 'OK' && lastGestureRef.current !== 'OK') {
      handleSaveWork();
    }

    lastGestureRef.current = gesture;
  }, [applyFingerSeason, currentScene, finalizeCurrentStroke, handleSaveWork, pushLog]);

  // 手工清空画布
  const handleClearAll = () => {
    setStrokes([]);
    setAiShapes([]);
    setCompletedShapes([]);
    setCurrentStroke([]);
    currentStrokeRef.current = [];
    lastDrawPointRef.current = null;
    pushLog('[SYSTEM: 手工清空全息空间]');
  };

  const isCyberMode = handsInteraction.mode === 'Cyberpunk';

  return (
    <div className={`magic-workspace ${isCyberMode ? 'cyberpunk-filter' : ''}`}>
      
      {/* 1. 科幻全息扫描线与网格背景 */}
      <div className="grid-bg-overlay" />
      <div className="scanning-line" />

      {/* 2. 沉浸式三维/二维视口容器 (统一镜像以实现镜面交互) */}
      <div
        className="workspace-viewport"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          transform: 'scaleX(-1)', // 水平反转，使双手对齐
          zIndex: 1,
        }}
      >
        {/* 3D WebGL 特效层 */}
        <ThreeEffects
          handsInteraction={handsInteraction}
          currentScene={currentScene}
          season={season}
          aiShapes={aiShapes}
        />

        {/* 2D 霓虹画笔绘图层 */}
        <MagicCanvas
          strokes={strokes}
          currentStroke={currentStroke}
          liveCurrentStrokeRef={currentStrokeRef}
          brushColor={brushColor}
          brushWidth={brushWidth}
          completedShapes={completedShapes}
        />
      </div>

      {/* 3. 悬浮全息准星 (指尖定位，跟随镜像视口转换) */}
      {cursorPos && (
        <div
          className={`reticle-cursor ${isCyberMode ? 'pink-glow' : ''}`}
          style={{
            left: `${(1 - cursorPos.x) * 100}%`,
            top: `${cursorPos.y * 100}%`,
          }}
        />
      )}

      {/* 4. 左侧面板：维度空间与颜色控制 */}
      <div className={`hud-panel panel-left glass-panel ${isCyberMode ? 'glitch-border' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Compass className={isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'} size={18} />
          <h2 className={`orbitron ${isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'}`} style={{ margin: 0, fontSize: 16 }}>DIMENSIONS</h2>
        </div>
        <p style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.45)', margin: '8px 0 16px 0' }}>
          激活特定的 3D 全息平行时空：
        </p>

        <div className="scene-cards-list">
          {SCENES.map((sceneItem) => (
            <div
              key={sceneItem.id}
              role="button"
              tabIndex={0}
              aria-pressed={currentScene === sceneItem.id}
              className={`scene-card ${currentScene === sceneItem.id ? 'active' : ''} ${isCyberMode ? 'cyber-active' : ''}`}
              onClick={() => {
                setCurrentScene(sceneItem.id);
                setRecognitionLogs((prev) => [`[DIMENSION CHANGE: 已跳转至 -> ${sceneItem.label}]`, ...prev]);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setCurrentScene(sceneItem.id);
                  setRecognitionLogs((prev) => [`[DIMENSION CHANGE: 已跳转至 -> ${sceneItem.label}]`, ...prev]);
                }
              }}
            >
              <div>
                <div className="scene-card-title">{sceneItem.label}</div>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>
                  {sceneItem.id === 'tree' ? `环境季度: ${
                    SEASON_LABELS[season]
                  }` : 'WebGL WebGL3D 空间就绪'}
                </div>
              </div>
              <span className={`scene-card-badge orbitron ${isCyberMode ? 'pink' : ''}`}>{sceneItem.badge}</span>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, borderTop: '1px solid rgba(0, 229, 255, 0.15)', paddingTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 'bold', marginBottom: 8 }} className={`orbitron ${isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'}`}>
            BRUSH COLOR SELECTOR
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {['#00e5ff', '#ff007f', '#ffaa00', '#00ffaa', '#ffffff'].map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`切换画笔颜色 ${color}`}
                onClick={() => setBrushColor(color)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: brushColor === color ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.3)',
                  backgroundColor: color,
                  cursor: 'pointer',
                  boxShadow: brushColor === color ? `0 0 12px ${color}` : 'none',
                  transition: 'transform 0.15s ease',
                }}
              />
            ))}
          </div>
          <button
            className={`hologram-btn ${isCyberMode ? 'pink-btn' : ''}`}
            onClick={() => setShowHelp(true)}
            title="查看可用手势"
            aria-label="查看可用手势帮助"
            style={{ padding: '8px 10px' }}
          >
            <HelpCircle size={16} />
            手势
          </button>
        </div>
      </div>

      {/* 5. 右侧面板：摄像头运动追踪与本地 AI 控制台 */}
      <div className="hud-panel panel-right">
        
        {/* 摄像头运动追踪 */}
        <div className={`glass-panel ${isCyberMode ? 'glitch-border' : ''}`} style={{ padding: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 8px 10px 8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Video className={isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'} size={16} />
              <span className="orbitron" style={{ fontSize: 12, fontWeight: 700 }}>TRACKING CAMERA</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div className={`pulse-indicator ${isCyberMode ? 'pink' : ''}`} />
              <span className="orbitron" style={{ fontSize: 10, color: isCyberMode ? 'var(--hud-pink)' : 'var(--hud-cyan)' }}>ONLINE</span>
            </div>
          </div>

          <div style={{ width: '100%', height: 180 }}>
            <CameraHandTracker
              onUpdate={handleTrackerUpdate}
              isActive={true}
            />
          </div>
        </div>

        {/* Local AI 识别控制台 */}
        <div className={`glass-panel ${isCyberMode ? 'glitch-border' : ''}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cpu className={isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'} size={16} />
              <span className="orbitron" style={{ fontSize: 13, fontWeight: 700 }}>COGNITION MATRIX</span>
            </div>
            <span className={`${isCyberMode ? 'glow-text-pink' : 'glow-text-green'} orbitron`} style={{ fontSize: 11 }}>
              LOCAL ONLY
            </span>
          </div>

          {/* 状态看板 */}
          <div style={{ padding: 10, background: 'rgba(0,0,0,0.2)', border: `1px dashed ${isCyberMode ? 'rgba(255,0,127,0.15)' : 'rgba(0,229,255,0.15)'}`, borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>AI 引擎核心</span>
              <span className={`${isCyberMode ? 'glow-text-pink' : 'glow-text-green'} orbitron`} style={{ fontSize: 11 }}>
                LOCAL AI STANDBY
              </span>
            </div>
          </div>

          {/* 雷达与姿态流数据 */}
          <div style={{ marginTop: 10, padding: '6px 10px', background: 'rgba(0,0,0,0.15)', borderRadius: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, fontFamily: 'monospace', color: 'rgba(255,255,255,0.4)' }}>
            <span>SENSOR STREAM:</span>
            <span className="orbitron" style={{ color: isCyberMode ? 'var(--hud-pink)' : 'var(--hud-cyan)' }}>{hologramData}</span>
          </div>

          {/* 交互日志馈送 */}
          <div style={{ marginTop: 14 }}>
            <div className="orbitron" style={{ fontSize: 11, fontWeight: 'bold', color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>
              COGNITIVE FEEDS
            </div>
            <div 
              className="feeds-log-container"
              style={{ 
                height: 100, 
                overflowY: 'auto', 
                background: 'rgba(0,0,0,0.25)', 
                borderRadius: 6, 
                padding: 8,
                fontFamily: 'monospace',
                fontSize: 10,
                lineHeight: 1.4,
                color: isCyberMode ? 'rgba(255, 0, 127, 0.75)' : 'rgba(0, 229, 255, 0.75)',
                border: `1px solid rgba(0,0,0,0.15)`
              }}
            >
              {recognitionLogs.map((log, i) => (
                <div key={i} style={{ marginBottom: 4, borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 2 }}>
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* 6. 底部面板：空间传感器 HUD 仪表盘 */}
      <div className={`hud-panel panel-bottom glass-panel ${isCyberMode ? 'glitch-border' : ''}`}>
        
        {/* 左侧：当前手势状态 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="orbitron" style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>CURRENT POSE</span>
            <span 
              className={`orbitron ${isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'}`} 
              style={{ fontSize: 20, fontWeight: 900, textTransform: 'uppercase', marginTop: 2 }}
            >
              {activeGesture === 'PointForward' ? 'DRAWING / 画线' :
               activeGesture === 'Point' ? 'ARMED / 竖起食指' :
               activeGesture === 'Fist' ? 'FIST / 停止绘制' :
               activeGesture === 'OpenHand' ? 'OPEN / 清空或挥手' :
               activeGesture === 'OK' ? 'OK / 保存作品' : 'NO HANDS'}
            </span>
            <span className="orbitron" style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginTop: 6 }}>
              DRAW MODE: {drawingMode.toUpperCase()}
            </span>
          </div>
        </div>

        {/* 中间：双手互动模式 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="orbitron" style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>INTERACTION MATRIX</span>
          <span 
            className="orbitron" 
            style={{ 
              fontSize: 16, 
              fontWeight: 700, 
              color: handsInteraction.mode !== 'None' ? 'var(--hud-pink)' : '#ffffff',
              textShadow: handsInteraction.mode !== 'None' ? '0 0 8px rgba(255,0,127,0.6)' : 'none',
              marginTop: 4 
            }}
          >
            {INTERACTION_LABELS[handsInteraction.mode]}
          </span>
        </div>

        {/* 右侧：传感器延迟与 FPS */}
        <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', width: 90 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.4)' }} className="orbitron">
              <span>LATENCY</span>
              <span className={isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'}>{latency}ms</span>
            </div>
            <div className="hud-chart-container">
              <div className="hud-chart-bar" style={{ width: `${Math.min(100, (latency / 120) * 100)}%`, background: isCyberMode ? 'var(--hud-pink)' : 'var(--hud-cyan)' }} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', width: 60 }}>
            <span className="orbitron" style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>RENDER FPS</span>
            <span className={`orbitron ${isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'}`} style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
              {fps} <span style={{ fontSize: 10, fontWeight: 400 }}>FPS</span>
            </span>
          </div>

          {/* 底部功能按键 */}
          <div style={{ display: 'flex', gap: 10, borderLeft: `1px solid ${isCyberMode ? 'rgba(255,0,127,0.2)' : 'rgba(0, 229, 255, 0.2)'}`, paddingLeft: 16 }}>
            <button className={`hologram-btn ${isCyberMode ? 'pink-btn' : ''}`} onClick={handleClearAll} title="清空画布与物体" aria-label="清空画布与空间物体">
              <Trash2 size={14} />
            </button>
            <button className={`hologram-btn ${isCyberMode ? 'pink-btn' : ''}`} onClick={handleSaveWork} title="保存当前截图" aria-label="保存 2D 画布和合成截图">
              <Download size={14} />
            </button>
          </div>

        </div>

      </div>

      {showHelp && (
        <div className="gesture-help-backdrop" role="dialog" aria-modal="true" aria-labelledby="gesture-help-title">
          <section className={`gesture-help-panel glass-panel ${isCyberMode ? 'glitch-border' : ''}`}>
            <div className="gesture-help-header">
              <div>
                <div className="orbitron gesture-help-kicker">GESTURE MANUAL</div>
                <h2 id="gesture-help-title" className={isCyberMode ? 'glow-text-pink' : 'glow-text-cyan'}>
                  可用手势帮助
                </h2>
              </div>
              <button
                className={`hologram-btn ${isCyberMode ? 'pink-btn' : ''}`}
                onClick={() => setShowHelp(false)}
                aria-label="关闭手势帮助"
                title="关闭"
              >
                <X size={16} />
              </button>
            </div>

            <div className="gesture-help-grid">
              {HELP_SECTIONS.map((section) => {
                const Icon = section.icon;
                return (
                  <div className="gesture-help-section" key={section.title}>
                    <div className="gesture-help-section-title">
                      <Icon size={16} />
                      <span>{section.title}</span>
                    </div>
                    <div className="gesture-help-items">
                      {section.items.map((item) => (
                        <div className="gesture-help-item" key={`${section.title}-${item.gesture}`}>
                          <div>
                            <strong>{item.gesture}</strong>
                            <p>{item.action}</p>
                          </div>
                          <span>{item.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

    </div>
  );
}
