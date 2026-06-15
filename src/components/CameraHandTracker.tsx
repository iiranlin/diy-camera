import React, { useRef, useEffect } from 'react';
import type { Results } from '@mediapipe/hands';
import '@mediapipe/hands';
import '@mediapipe/camera_utils';
import { detectHandsInteraction } from '../utils/gestureDetector';
import type { HandData, HandsInteractionResult } from '../utils/gestureDetector';

interface TrackerData {
  handsInteraction: HandsInteractionResult;
  latency: number;
  fps: number;
}

interface CameraHandTrackerProps {
  onUpdate: (data: TrackerData) => void;
  isActive: boolean;
}

export const CameraHandTracker: React.FC<CameraHandTrackerProps> = ({
  onUpdate,
  isActive,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRef = useRef<any | null>(null);
  const handsRef = useRef<any | null>(null);
  const prevInteractionModeRef = useRef<HandsInteractionResult['mode']>('None');
  const frameStartRef = useRef<number>(performance.now());

  useEffect(() => {
    if (!isActive) return;

    const videoElement = videoRef.current;
    const canvasElement = hudCanvasRef.current;
    if (!videoElement || !canvasElement) return;

    const canvasCtx = canvasElement.getContext('2d');
    if (!canvasCtx) return;

    let frameCount = 0;
    let currentFps = 30;
    let fpsWindowStart = performance.now();

    // 自定义绘制手部全息骨架线
    const drawHologramSkeleton = (landmarks: any[], isLeft: boolean) => {
      canvasCtx.shadowBlur = 8;
      canvasCtx.shadowColor = isLeft ? '#00e5ff' : '#ff007f';
      canvasCtx.strokeStyle = isLeft ? 'rgba(0, 229, 255, 0.85)' : 'rgba(255, 0, 127, 0.85)';
      canvasCtx.fillStyle = isLeft ? '#00ffff' : '#ff33aa';
      canvasCtx.lineWidth = 3;

      // 手指连线骨架定义
      const connections = [
        [0, 1, 2, 3, 4], // Thumb
        [0, 5, 6, 7, 8], // Index
        [9, 10, 11, 12], // Middle
        [13, 14, 15, 16], // Ring
        [0, 17, 18, 19, 20], // Pinky
        [5, 9, 13, 17], // Palm MCP connection
      ];

      // 1. 绘制关节点之间的连线
      connections.forEach((path) => {
        canvasCtx.beginPath();
        path.forEach((idx, step) => {
          const pt = landmarks[idx];
          if (!pt) return;
          const x = pt.x * canvasElement.width;
          const y = pt.y * canvasElement.height;
          if (step === 0) {
            canvasCtx.moveTo(x, y);
          } else {
            canvasCtx.lineTo(x, y);
          }
        });
        canvasCtx.stroke();
      });

      // 2. 绘制关节点的小圆圈
      landmarks.forEach((pt) => {
        const x = pt.x * canvasElement.width;
        const y = pt.y * canvasElement.height;
        canvasCtx.beginPath();
        canvasCtx.arc(x, y, 4, 0, 2 * Math.PI);
        canvasCtx.fill();
      });

      // 重置阴影
      canvasCtx.shadowBlur = 0;
    };

    // MediaPipe 的浏览器包主要通过全局构造函数暴露能力。
    const HandsConstructor = (window as any).Hands;
    const CameraConstructor = (window as any).Camera;

    // 如果提取出来的依然不是 function，做兜底和报警，防止 React 全屏渲染崩溃
    if (typeof HandsConstructor !== 'function' || typeof CameraConstructor !== 'function') {
      console.error('MediaPipe 构造函数提取失败或类型不匹配:', { 
        HandsConstructor, 
        CameraConstructor,
      });
      return;
    }

    // 初始化 MediaPipe Hands 实例
    const hands = new HandsConstructor({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    handsRef.current = hands;

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 0,
      minDetectionConfidence: 0.65,
      minTrackingConfidence: 0.65,
    });

    // 处理 MediaPipe 返回的结果
    hands.onResults((results: Results) => {
      const now = performance.now();
      const inferenceLatency = Math.round(now - frameStartRef.current);

      // 帧率计算
      frameCount++;
      if (frameCount % 10 === 0) {
        const elapsed = now - fpsWindowStart;
        currentFps = elapsed > 0 ? Math.round((10 * 1000) / elapsed) : currentFps;
        fpsWindowStart = now;
      }

      // 清空 HUD 骨架绘制画布
      canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

      const parsedHands: HandData[] = [];

      if (results.multiHandLandmarks && results.multiHandedness) {
        results.multiHandLandmarks.forEach((landmarks, index) => {
          const handedness = results.multiHandedness[index];
          // MediaPipe 返回的 Left/Right 是图像层面的，我们需要和用户右手习惯对齐
          const label = handedness.label === 'Left' ? 'Left' : 'Right';
          
          parsedHands.push({
            label,
            landmarks,
          });

          // 绘制关节点全息骨架线
          drawHologramSkeleton(landmarks, label === 'Left');
        });
      }

      // 计算单手和双手姿态
      let handsInteraction: HandsInteractionResult = { mode: 'None', distance: 0 };
      if (parsedHands.length > 0) {
        handsInteraction = detectHandsInteraction(parsedHands, prevInteractionModeRef.current);
      }
      prevInteractionModeRef.current = handsInteraction.mode;

      // 回调数据给 App.tsx
      onUpdate({
        handsInteraction,
        latency: inferenceLatency,
        fps: currentFps || 30,
      });
    });

    // 启动摄像头
    const camera = new CameraConstructor(videoElement, {
      onFrame: async () => {
        if (videoElement.readyState >= 2) {
          frameStartRef.current = performance.now();
          await hands.send({ image: videoElement });
        }
      },
      width: 480,
      height: 360,
    });

    cameraRef.current = camera;
    
    camera.start()
      .then(() => {
        if (videoElement.srcObject) {
          streamRef.current = videoElement.srcObject as MediaStream;
        }
      })
      .catch((err: any) => {
        console.error('无法启动摄像头: ', err);
      });

    return () => {
      // 销毁和清理
      if (cameraRef.current) {
        // camera_utils Camera 没有直接的 stop() 方法，但我们可以通过关闭 stream 来释放摄像头
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
        }
      }
      if (handsRef.current) {
        handsRef.current.close();
      }
    };
  }, [isActive, onUpdate]);

  return (
    <div
      className="tracker-container"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1px solid rgba(0, 229, 255, 0.3)',
        background: '#050c18',
        boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.5)',
      }}
    >
      {/* 隐藏的视频元素，或者作为背景预览 */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scaleX(-1)', // 画面水平镜像翻转
          opacity: 0.85,
        }}
      />

      {/* 叠加在视频上面的全息骨架 Canvas */}
      <canvas
        ref={hudCanvasRef}
        width={320}
        height={240}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scaleX(-1)', // 骨架也要水平镜像对齐
          pointerEvents: 'none',
        }}
      />
      
      {/* HUD 边角科技装饰 */}
      <div className="hud-corner-top-left" style={{ position: 'absolute', top: 4, left: 4, width: 12, height: 12, borderTop: '2px solid #00e5ff', borderLeft: '2px solid #00e5ff', pointerEvents: 'none' }} />
      <div className="hud-corner-top-right" style={{ position: 'absolute', top: 4, right: 4, width: 12, height: 12, borderTop: '2px solid #00e5ff', borderRight: '2px solid #00e5ff', pointerEvents: 'none' }} />
      <div className="hud-corner-bottom-left" style={{ position: 'absolute', bottom: 4, left: 4, width: 12, height: 12, borderBottom: '2px solid #00e5ff', borderLeft: '2px solid #00e5ff', pointerEvents: 'none' }} />
      <div className="hud-corner-bottom-right" style={{ position: 'absolute', bottom: 4, right: 4, width: 12, height: 12, borderBottom: '2px solid #00e5ff', borderRight: '2px solid #00e5ff', pointerEvents: 'none' }} />
    </div>
  );
};
