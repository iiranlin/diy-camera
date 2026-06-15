import React, { useRef, useEffect } from 'react';

interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: Point[];
  color: string;
  width: number;
  fadeStartTime?: number; // 标记开始淡出的时间
}

export interface CompletedShape {
  id: string;
  type: 'circle' | 'triangle' | 'heart' | 'star' | 'tree';
  x: number;
  y: number;
  color: string;
  createdAt: number;
}

interface MagicCanvasProps {
  strokes: Stroke[];
  currentStroke: Point[];
  liveCurrentStrokeRef?: React.RefObject<Point[]>;
  brushColor: string;
  brushWidth: number;
  completedShapes: CompletedShape[];
}

// 辅助函数：十六进制颜色转RGBA以支持透明填充
function hexToRgba(hex: string, alpha: number): string {
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const MagicCanvas: React.FC<MagicCanvasProps> = ({
  strokes,
  currentStroke,
  liveCurrentStrokeRef,
  brushColor,
  brushWidth,
  completedShapes,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // 用 ref 存下当前的参数，让动画循环（60fps）能即时取到最新值，避免高频触发 React 重绘
  const paramsRef = useRef({ strokes, currentStroke, liveCurrentStrokeRef, brushColor, brushWidth, completedShapes });
  
  useEffect(() => {
    paramsRef.current = { strokes, currentStroke, liveCurrentStrokeRef, brushColor, brushWidth, completedShapes };
  }, [strokes, currentStroke, liveCurrentStrokeRef, brushColor, brushWidth, completedShapes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const resizeCanvas = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      canvas.width = rect?.width || window.innerWidth;
      canvas.height = rect?.height || window.innerHeight;
    };

    // 绘制手绘笔迹
    const drawStroke = (strokePoints: Point[], color: string, width: number, opacity: number) => {
      if (strokePoints.length < 2) return;
      ctx.beginPath();
      
      ctx.strokeStyle = hexToRgba(color, opacity);
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = opacity * 15;

      const startX = strokePoints[0].x * canvas.width;
      const startY = strokePoints[0].y * canvas.height;
      ctx.moveTo(startX, startY);

      for (let i = 1; i < strokePoints.length; i++) {
        const x = strokePoints[i].x * canvas.width;
        const y = strokePoints[i].y * canvas.height;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    // 绘制 2D AI 自动补全几何图形
    const drawCompletedShape = (shape: CompletedShape) => {
      const now = Date.now();
      const elapsed = now - shape.createdAt;
      const duration = 1500; // 动画总持续 1.5 秒
      if (elapsed > duration) return;

      const progress = elapsed / duration;
      const opacity = 1 - progress;
      const scale = 0.5 + progress * 0.6; // 生长缩放效果
      
      const x = shape.x * canvas.width;
      const y = shape.y * canvas.height;
      
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = hexToRgba(shape.color, opacity);
      ctx.fillStyle = hexToRgba(shape.color, opacity * 0.08);
      ctx.shadowColor = shape.color;
      ctx.shadowBlur = opacity * 20;

      if (shape.type === 'circle') {
        const r = 0.08 * canvas.width * scale;
        // 绘制主圆
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();

        // 绘制 8 条发光光芒 (太阳)
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4 + timeRotationRef.current;
          const rStart = r * 1.15;
          const rEnd = r * 1.45;
          ctx.moveTo(x + Math.cos(angle) * rStart, y + Math.sin(angle) * rStart);
          ctx.lineTo(x + Math.cos(angle) * rEnd, y + Math.sin(angle) * rEnd);
        }
        ctx.stroke();
      } 
      else if (shape.type === 'triangle') {
        const wHalf = 0.09 * canvas.width * scale;
        const h = 0.12 * canvas.height * scale;
        
        ctx.beginPath();
        ctx.moveTo(x, y - h / 2); // 顶点
        ctx.lineTo(x - wHalf, y + h / 2); // 左底角
        ctx.lineTo(x + wHalf, y + h / 2); // 右底角
        ctx.closePath();
        ctx.stroke();
        ctx.fill();

        // 绘制全息雪线横向条纹
        ctx.beginPath();
        ctx.moveTo(x - wHalf * 0.4, y + h * 0.1);
        ctx.lineTo(x + wHalf * 0.4, y + h * 0.1);
        ctx.moveTo(x - wHalf * 0.2, y - h * 0.1);
        ctx.lineTo(x + wHalf * 0.2, y - h * 0.1);
        ctx.stroke();
      } 
      else if (shape.type === 'heart') {
        const s = 0.12 * canvas.width * scale;
        
        ctx.beginPath();
        // 底部尖端为起点
        ctx.moveTo(x, y + s * 0.45);
        // 左半边弧
        ctx.bezierCurveTo(x - s * 0.6, y - s * 0.2, x - s * 0.2, y - s * 0.6, x, y - s * 0.25);
        // 右半边弧
        ctx.bezierCurveTo(x + s * 0.2, y - s * 0.6, x + s * 0.6, y - s * 0.2, x, y + s * 0.45);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      } 
      else if (shape.type === 'star') {
        const rOut = 0.085 * canvas.width * scale;
        const rIn = 0.035 * canvas.width * scale;
        
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const angle = (i * Math.PI) / 5 - Math.PI / 2 + timeRotationRef.current * 0.5;
          const r = i % 2 === 0 ? rOut : rIn;
          const px = x + Math.cos(angle) * r;
          const py = y + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      } 
      else if (shape.type === 'tree') {
        const w = 0.11 * canvas.width * scale;
        const h = 0.15 * canvas.height * scale;
        
        // 1. 绘制垂直树干
        ctx.beginPath();
        ctx.moveTo(x, y + h / 2);
        ctx.lineTo(x, y - h / 2);
        ctx.stroke();

        // 2. 绘制 3 层三角形树冠
        ctx.beginPath();
        // 底部层
        ctx.moveTo(x, y);
        ctx.lineTo(x - w / 2, y + h * 0.35);
        ctx.lineTo(x + w / 2, y + h * 0.35);
        ctx.closePath();
        
        // 中间层
        ctx.moveTo(x, y - h * 0.2);
        ctx.lineTo(x - w * 0.38, y + h * 0.1);
        ctx.lineTo(x + w * 0.38, y + h * 0.1);
        ctx.closePath();

        // 顶部层
        ctx.moveTo(x, y - h * 0.42);
        ctx.lineTo(x - w * 0.22, y - h * 0.15);
        ctx.lineTo(x + w * 0.22, y - h * 0.15);
        ctx.closePath();

        ctx.stroke();
        ctx.fill();
      }
    };

    const timeRotationRef = { current: 0 };

    const updateAndDraw = () => {
      timeRotationRef.current += 0.015;
      
      const { strokes, currentStroke, liveCurrentStrokeRef, brushColor, brushWidth, completedShapes } = paramsRef.current;
      const liveStroke = liveCurrentStrokeRef?.current ?? currentStroke;
      
      // 清空画布
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 1. 绘制历史笔迹（考虑淡出时间）
      const now = Date.now();
      strokes.forEach((stroke) => {
        let opacity = 1.0;
        if (stroke.fadeStartTime !== undefined) {
          const elapsed = now - stroke.fadeStartTime;
          opacity = Math.max(0, 1.0 - elapsed / 1000); // 1秒内淡出消失
        }
        if (opacity > 0.01) {
          drawStroke(stroke.points, stroke.color, stroke.width, opacity);
        }
      });

      // 2. 绘制当前正在手绘的笔迹 (不透明)
      if (liveStroke.length > 0) {
        drawStroke(liveStroke, brushColor, brushWidth, 1.0);
      }

      // 3. 绘制 AI 补全出的 2D 图形
      completedShapes.forEach((shape) => {
        drawCompletedShape(shape);
      });

      // 重置阴影，保障其他绘制效率
      ctx.shadowBlur = 0;

      animationFrameId = requestAnimationFrame(updateAndDraw);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // 启动动画帧主循环
    animationFrameId = requestAnimationFrame(updateAndDraw);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="magic-canvas-layer"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 10,
        pointerEvents: 'none',
      }}
    />
  );
};
