import { GoogleGenAI } from "@google/genai";
import { ParkingLotStats, PredictionPoint } from "../types";

const LOCAL_STORAGE_KEY = 'tongji_parking_gemini_key';

export const saveApiKey = (key: string) => {
  if (key) {
    localStorage.setItem(LOCAL_STORAGE_KEY, key);
  }
};

export const hasValidApiKey = (): boolean => {
  const localKey = localStorage.getItem(LOCAL_STORAGE_KEY);
  const envKey = typeof process !== 'undefined' ? process.env.API_KEY : undefined;
  return !!(localKey || envKey);
};

const initGenAI = () => {
  // 优先使用环境变量（本地开发），其次使用 LocalStorage（部署后访客模式）
  let apiKey = typeof process !== 'undefined' ? process.env.API_KEY : undefined;
  
  if (!apiKey) {
    apiKey = localStorage.getItem(LOCAL_STORAGE_KEY) || undefined;
  }

  if (!apiKey) {
    console.warn("Gemini API Key is missing. Please configure it in settings.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateParkingReport = async (
  stats: ParkingLotStats[],
  predictionData: PredictionPoint[]
): Promise<string> => {
  const ai = initGenAI();
  if (!ai) return "请先点击首页右上角的设置图标，配置您的 Google Gemini API Key。";

  const prompt = `
    作为同济大学嘉定校区的智慧停车管理助手，请根据以下数据生成一份简要的分析报告。
    
    当前停车场状态:
    ${JSON.stringify(stats, null, 2)}
    
    未来24小时预测趋势 (抽样):
    ${JSON.stringify(predictionData.filter((_, i) => i % 4 === 0), null, 2)}
    
    请分析：
    1. 当前哪个停车场压力最大？
    2. 预计今天的停车高峰时间段。
    3. 给管理者的调度建议（例如：是否需要开放临时停车区，或引导车辆去空闲区域）。
    
    请保持回答简洁、专业，格式为Markdown。
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "无法生成报告。";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "生成报告时发生错误。请检查您的 API Key 是否有效。";
  }
};

export const getAIChatResponse = async (userMessage: string): Promise<string> => {
  const ai = initGenAI();
  if (!ai) return "请先在首页配置 API Key 以激活智能客服。";

  const systemInstruction = `
    你现在是“同济智停”的智能客服机器人。你的服务对象是同济大学嘉定校区的师生和访客。
    
    【知识库 - 同济大学嘉定校区】：
    1. **地址**：上海市嘉定区曹安公路4800号。
    2. **主要停车场**：
       - 图书馆地下车库（车位最充足，靠近核心教学区）。
       - 体育中心停车场（适合前往体育馆、游泳馆的人员）。
       - 行政楼前广场（车位较紧张，适合办理行政事务）。
       - 北门访客停车场（社会车辆主要入口）。
    3. **收费标准**：
       - 校内教职工车辆/已登记车辆：免费通林。
       - 社会车辆：首小时免费，之后5元/小时，单日封顶40元。
    4. **高峰提示**：通常工作日 08:00-09:30 和 16:30-18:00 为进出高峰。
    5. **系统功能**：本系统提供“实时车位查询”、“未来拥堵预测”和“车位预约”功能。
    
    【回答规则】：
    - 语气亲切、专业、简洁。
    - 如果用户询问你不知道的信息，请建议他们联系人工管理员（界面上有管理员会查看消息）。
    - 既然是客服对话，请不要长篇大论，尽量用口语化的短句回答。
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userMessage,
      config: {
        systemInstruction: systemInstruction,
      }
    });
    return response.text || "抱歉，我暂时无法回答这个问题，请等待人工客服介入。";
  } catch (error) {
    console.error("Gemini Chat Error:", error);
    return "系统繁忙，请检查 API Key 或稍后再试。";
  }
};