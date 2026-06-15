import { useState, useCallback } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';

interface Point {
  x: number;
  y: number;
}

export type ShapeType = 'circle' | 'triangle' | 'heart' | 'star' | 'tree' | 'unknown';

interface RecognitionResult {
  shape: ShapeType;
  confidence: number;
  explanation: string;
}

export const useGeminiRecognizer = () => {
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 将一笔轨迹点数组绘制在离屏 Canvas 上，并输出纯 Base64 的 PNG 数据
  const strokeToBase64 = useCallback((points: Point[]): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // 1. 填充白底
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. 绘制黑色笔迹
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (points.length > 0) {
      ctx.beginPath();
      // 在 256x256 范围内绘制
      ctx.moveTo(points[0].x * canvas.width, points[0].y * canvas.height);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x * canvas.width, points[i].y * canvas.height);
      }
      ctx.stroke();
    }

    // 3. 转换为 Data URL 并裁剪 base64 前缀
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl.replace(/^data:image\/png;base64,/, '');
  }, []);

  const recognizeStroke = useCallback(
    async (points: Point[], apiKey: string): Promise<RecognitionResult | null> => {
      if (points.length < 5) return null; // 点太少不进行识别
      if (!apiKey) {
        setError('请在右上角配置 Gemini API Key！');
        return null;
      }

      setIsRecognizing(true);
      setError(null);

      try {
        const base64Image = strokeToBase64(points);
        if (!base64Image) {
          throw new Error('Canvas 轨迹图像生成失败');
        }

        // 初始化 Gemini SDK
        const genAI = new GoogleGenerativeAI(apiKey);
        
        // 选用 gemini-2.5-flash 模型，速度极快，识别简笔画能力极强
        const model = genAI.getGenerativeModel({
          model: 'gemini-2.5-flash',
          generationConfig: {
            responseMimeType: 'application/json', // 强制返回 JSON 格式
          },
        });

        // 构造多模态请求包
        const imagePart = {
          inlineData: {
            data: base64Image,
            mimeType: 'image/png',
          },
        };

        const prompt = `你是一个简笔画轨迹图形识别专家。
任务：请识别这张手绘轨迹线框图中，用户绘制的图案属于以下哪种图形：
- "circle" (代表太阳、圆形)
- "triangle" (代表山峰、三角形)
- "heart" (代表爱心)
- "star" (代表五角星、发光星体)
- "tree" (代表3D树木)
- "unknown" (无法识别的乱画或无法对应上述分类)

请严格输出为 JSON 格式，属性包括：
- shape: "circle" | "triangle" | "heart" | "star" | "tree" | "unknown"
- confidence: 置信度数值 (0.0 到 1.0)
- explanation: 简短的中文识别依据

例如：{"shape": "circle", "confidence": 0.95, "explanation": "笔迹基本围成了一个封闭的圆环"}
请直接输出 JSON，不要包装在 markdown 代码块 \`\`\`json 中。`;

        const result = await model.generateContent([prompt, imagePart]);
        const text = result.response.text();
        
        // 解析返回的 JSON 数据
        const responseData: RecognitionResult = JSON.parse(text);
        setIsRecognizing(false);
        return responseData;
      } catch (err: any) {
        console.error('Gemini 识别出错: ', err);
        setError(err.message || 'Gemini 识别发生未知错误');
        setIsRecognizing(false);
        return null;
      }
    },
    [strokeToBase64]
  );

  return {
    recognizeStroke,
    isRecognizing,
    error,
    setError,
  };
};
