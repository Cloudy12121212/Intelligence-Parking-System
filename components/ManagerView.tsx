
import React, { useState, useEffect, useRef } from 'react';
import { PARKING_LOTS } from '../constants';
import { PredictionChart } from './DashboardCharts';
import { calculateStatsFromRecords, simulateTrainingProcess } from '../services/predictionService';
import { generateParkingReport } from '../services/geminiService';
import { PredictionPoint, ParkingRecord, ReservationStatus } from '../types';
import { useParkingContext } from '../context/ParkingContext';

declare global {
  interface Window {
    XLSX: any;
  }
}

// Excel Serial Date Converter (e.g. 45292 -> 2024-01-01)
const excelSerialToDate = (serial: number): Date => {
  const utc_days  = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400;                                      
  const date_info = new Date(utc_value * 1000);
  return date_info;
}

// Helper to normalize any date string/object to YYYY-MM-DD
const normalizeDateToISO = (input: any): string | null => {
  if (!input) return null;
  
  let d: Date | null = null;

  if (!isNaN(Number(input)) && Number(input) > 20000) {
    d = excelSerialToDate(Number(input));
  } 
  else {
    let cleanInput = typeof input === 'string' ? input.trim() : input;
    if (typeof cleanInput === 'string') {
        cleanInput = cleanInput.replace(/\./g, '-').replace(/\//g, '-');
    }
    d = new Date(cleanInput);
  }
  
  if (!d || isNaN(d.getTime())) return null;
  
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const fixWorksheetRange = (ws: any) => {
  if (!ws || !window.XLSX) return;
  
  let maxRow = 0;
  let maxCol = 0;
  
  Object.keys(ws).forEach(key => {
    if (key.startsWith('!')) return;
    const cell = window.XLSX.utils.decode_cell(key);
    if (cell.r > maxRow) maxRow = cell.r;
    if (cell.c > maxCol) maxCol = cell.c;
  });

  const newRange = window.XLSX.utils.encode_range({
    s: { c: 0, r: 0 },
    e: { c: maxCol, r: maxRow }
  });
  
  ws['!ref'] = newRange;
  return { maxRow, maxCol };
};

export const ManagerView: React.FC = () => {
  // Use Global Context
  const { 
    allRecords, 
    addRecords, 
    isModelReady, 
    setIsModelReady, 
    isTraining, 
    setIsTraining,
    lastTrained,
    setLastTrained,
    trainingLogs,
    addLog,
    clearLogs,
    reservations,
    updateReservationStatus,
    chatMessages,
    sendMessage
  } = useParkingContext();

  // View State (Tabs)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'reservations' | 'service'>('dashboard');

  // Local UI States
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [displayedRecords, setDisplayedRecords] = useState<ParkingRecord[]>([]);
  const [predictionData, setPredictionData] = useState<PredictionPoint[]>([]);
  const [report, setReport] = useState<string>('');
  const [loadingReport, setLoadingReport] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  
  // Chat State
  const [replyText, setReplyText] = useState('');
  
  const logsEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Initialize selectedDate based on existing records when component mounts/remounts
  useEffect(() => {
    if (allRecords.length > 0) {
        // Find the date with the most records in the current dataset
        const dateCounts: Record<string, number> = {};
        allRecords.forEach(r => {
            const iso = normalizeDateToISO(r.entryTime);
            if (iso) dateCounts[iso] = (dateCounts[iso] || 0) + 1;
        });
        const sortedDates = Object.entries(dateCounts).sort((a,b) => b[1] - a[1]);
        if (sortedDates.length > 0) {
            if (!dateCounts[selectedDate]) {
                 setSelectedDate(sortedDates[0][0]);
            }
        }
    }
  }, [allRecords.length]); // Only run when total count changes

  // Auto-scroll chat
  useEffect(() => {
    if (activeTab === 'service') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  // --- EFFECT: Filter & Calculate ---
  useEffect(() => {
    if (allRecords.length === 0) {
      setDisplayedRecords([]);
      setPredictionData([]);
      return;
    }

    // 1. Filter Records for the Table
    const filtered = allRecords.filter(r => {
      const recordDate = normalizeDateToISO(r.entryTime);
      return recordDate === selectedDate;
    });
    
    const sorted = [...filtered].sort((a, b) => {
       return (b.entryTime || '').localeCompare(a.entryTime || '');
    });
    setDisplayedRecords(sorted);

    // 2. Calculate Chart Data
    const stats = calculateStatsFromRecords(allRecords, selectedDate, isModelReady);
    setPredictionData(stats);

  }, [selectedDate, allRecords, isModelReady]);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [trainingLogs]);

  const handleGenerateReport = async () => {
    setLoadingReport(true);
    setReport('');
    const result = await generateParkingReport(PARKING_LOTS, predictionData);
    setReport(result);
    setLoadingReport(false);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    sendMessage(replyText, 'manager');
    setReplyText('');
  };

  const handleFileParse = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    // Do NOT clear logs, append separator
    addLog(`-----------------------------------`);
    addLog(`[System] Reading incremental file: ${file.name}...`);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const wb = window.XLSX.read(data, { type: 'array' });
        
        let bestSheetRecords: ParkingRecord[] = [];
        let bestSheetName = '';
        
        addLog(`[System] Scanning ${wb.SheetNames.length} sheets...`);

        for (const wsname of wb.SheetNames) {
            const ws = wb.Sheets[wsname];
            const dim = fixWorksheetRange(ws);
            if (!dim || dim.maxRow < 2) continue;

            const rawRows = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
            if (!rawRows || rawRows.length < 2) continue;

            let headerRowIndex = -1;
            let headers: string[] = [];
            const keywords = ['车牌', 'License', 'Plate', '进场', '入场', '进入', 'Entry', '时间', 'Time'];

            for (let i = 0; i < Math.min(rawRows.length, 20); i++) {
                const row = rawRows[i] as any[];
                if (!row) continue;
                const rowString = JSON.stringify(row).toLowerCase();
                if (keywords.some(k => rowString.includes(k.toLowerCase()))) {
                    headerRowIndex = i;
                    headers = row.map((cell: any) => String(cell).trim());
                    break;
                }
            }

            if (headerRowIndex === -1) continue;

            const getColIndex = (candidates: string[]) => {
                return headers.findIndex(h => {
                    const lowerH = h.toLowerCase();
                    return candidates.some(c => lowerH.includes(c.toLowerCase()));
                });
            };

            const licensePlateIdx = getColIndex(['车牌号', '车牌', 'Plate No', 'License']);
            const plateColorIdx = getColIndex(['颜色', 'Color', 'PlateColor']);
            const billingRuleIdx = getColIndex(['计费', 'Rule', 'Bill']);
            const entryGateIdx = getColIndex(['入口', 'EntryGate', 'InGate']);
            const entryTimeIdx = getColIndex(['入场', '进场', '进入', 'Entry Time', 'InTime']);
            const exitGateIdx = getColIndex(['出口', 'ExitGate', 'OutGate']);
            const exitTimeIdx = getColIndex(['出场', '离场', '离开', 'Exit Time', 'OutTime']);
            const durationIdx = getColIndex(['停车时间', '时长', 'Duration']);

            if (entryTimeIdx === -1) continue;

            const currentSheetData: ParkingRecord[] = [];
            for (let i = headerRowIndex + 1; i < rawRows.length; i++) {
                const row = rawRows[i] as any[];
                if (!row || row.length === 0) continue;

                const entryTimeVal = row[entryTimeIdx];
                if (entryTimeVal) {
                    currentSheetData.push({
                        id: `ROW-${i}-${Date.now()}`, // Temporary ID
                        licensePlate: licensePlateIdx !== -1 ? row[licensePlateIdx] : '未知车牌',
                        plateColor: plateColorIdx !== -1 ? row[plateColorIdx] : '',
                        billingRule: billingRuleIdx !== -1 ? row[billingRuleIdx] : '',
                        entryGate: entryGateIdx !== -1 ? row[entryGateIdx] : '',
                        entryTime: String(entryTimeVal), 
                        exitGate: exitGateIdx !== -1 ? row[exitGateIdx] : '',
                        exitTime: exitTimeIdx !== -1 ? row[exitTimeIdx] : null,
                        duration: durationIdx !== -1 ? row[durationIdx] : '-',
                    });
                }
            }

            if (currentSheetData.length > bestSheetRecords.length) {
                bestSheetRecords = currentSheetData;
                bestSheetName = wsname;
            }
        }

        if (bestSheetRecords.length === 0) {
             addLog(`[Error] No valid data found in ${file.name}.`);
             alert("未找到有效数据，请检查表头。");
             return;
        }

        const prevCount = allRecords.length;
        addRecords(bestSheetRecords);
        
        addLog(`[Success] Parsed ${bestSheetRecords.length} records from '${bestSheetName}'.`);
        addLog(`[System] Data merged. Model status reset to 'Pending Training'.`);
        
        const dateCounts: Record<string, number> = {};
        bestSheetRecords.forEach(r => {
            const iso = normalizeDateToISO(r.entryTime);
            if (iso) dateCounts[iso] = (dateCounts[iso] || 0) + 1;
        });
        const sortedDates = Object.entries(dateCounts).sort((a,b) => b[1] - a[1]);
        if (sortedDates.length > 0) {
             setSelectedDate(sortedDates[0][0]);
             addLog(`[System] View switched to dominant date in new file: ${sortedDates[0][0]}`);
        }

      } catch (err) {
        console.error(err);
        addLog(`[Error] Parsing failed: ${String(err)}`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const startRetraining = () => {
    if (allRecords.length === 0) {
      alert("请先上传数据");
      return;
    }
    setIsTraining(true);
    addLog("-----------------------------------");
    
    simulateTrainingProcess(
      (log) => addLog(log),
      () => {
        setIsTraining(false);
        setIsModelReady(true);
        setLastTrained(new Date().toLocaleString());
        addLog(`[System] Model Updated. Trained on total ${allRecords.length} records.`);
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Tab Navigation */}
      <div className="flex space-x-4 border-b border-gray-200 pb-2 mb-4">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === 'dashboard' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          📊 数据驾驶舱
        </button>
        <button
          onClick={() => setActiveTab('reservations')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === 'reservations' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          📋 预约管理中心
          {reservations.filter(r => r.status === ReservationStatus.PENDING).length > 0 && (
             <span className="ml-2 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
               {reservations.filter(r => r.status === ReservationStatus.PENDING).length}
             </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('service')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === 'service' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          💬 在线客服
          {chatMessages.length > 1 && chatMessages[chatMessages.length - 1].sender === 'user' && (
              <span className="ml-2 w-2 h-2 bg-red-500 rounded-full inline-block"></span>
          )}
        </button>
      </div>

      {activeTab === 'dashboard' ? (
        <>
          {/* Top Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <p className="text-sm font-medium text-gray-500">数据集总量 (累计)</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">{allRecords.length.toLocaleString()} <span className="text-xs font-normal text-gray-400">条记录</span></p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <p className="text-sm font-medium text-gray-500">当前日期流量 ({selectedDate})</p>
              <p className="text-2xl font-bold text-blue-600 mt-2">{displayedRecords.length.toLocaleString()} <span className="text-xs font-normal text-gray-400">辆次</span></p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <p className="text-sm font-medium text-gray-500">峰值时刻占用</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                 {predictionData.length > 0 ? Math.max(...predictionData.map(p => p.actual || 0)) : 0} 
                 <span className="text-xs font-normal text-gray-400"> 辆</span>
              </p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <p className="text-sm font-medium text-gray-500">模型状态</p>
              <p className="text-2xl font-bold text-indigo-600 mt-2">
                {isModelReady ? '已就绪 (v2.0)' : '待更新'} 
                <span className="text-xs font-normal text-gray-400 block">{isTraining ? '正在计算梯度...' : ''}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Chart Section */}
            <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">停车需求回归与预测</h2>
                  <p className="text-sm text-gray-500">
                    {allRecords.length === 0 
                      ? '请先上传数据启动分析' 
                      : isModelReady 
                        ? `LSTM 模型预测 (基于 ${allRecords.length} 条样本)` 
                        : `真实历史数据展示 (模型待训练)`}
                  </p>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="flex items-center bg-gray-100 rounded-lg p-1">
                    <input 
                      type="date" 
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="bg-transparent border-none text-sm font-medium text-gray-700 focus:ring-0 px-2 outline-none"
                    />
                  </div>
                  <div className="flex gap-2 text-xs">
                     <span className="flex items-center text-gray-500"><span className="w-2 h-2 rounded-full bg-blue-500 mr-1"></span>预测需求</span>
                     <span className="flex items-center text-gray-500"><span className="w-2 h-2 rounded-full bg-green-500 mr-1"></span>实际占用</span>
                  </div>
                </div>
              </div>
              <div className="flex-1 min-h-[300px] flex items-center justify-center">
                {allRecords.length > 0 ? (
                   <PredictionChart data={predictionData} />
                ) : (
                   <div className="text-center text-gray-400 border-2 border-dashed border-gray-200 rounded-lg p-10 w-full">
                     <p className="mb-2">暂无可视化数据</p>
                     <button onClick={() => fileInputRef.current?.click()} className="text-blue-500 hover:underline text-sm">点击此处上传 Excel</button>
                   </div>
                )}
              </div>
            </div>

            {/* AI Insight Section */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col h-full">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900">AI 智能分析报告</h2>
                <button 
                  onClick={handleGenerateReport}
                  disabled={loadingReport || allRecords.length === 0}
                  className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full hover:bg-indigo-100 disabled:opacity-50 transition-colors"
                >
                  {loadingReport ? 'Gemini 思考中...' : '生成分析'}
                </button>
              </div>
              <div className="flex-1 bg-gray-50 rounded-lg p-4 overflow-y-auto max-h-[350px] text-sm leading-relaxed text-gray-700 border border-gray-100">
                {report ? (
                  <div className="prose prose-sm">
                     {report.split('\n').map((line, i) => (
                       <p key={i} className="mb-2">{line}</p>
                     ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 text-center p-4">
                    <svg className="w-10 h-10 mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    <p>上传数据并训练模型后，点击按钮即可获取基于 Gemini 的深度诊断报告。</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Model Training & Data Source Panel */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                <h3 className="font-semibold text-gray-900">数据源配置与模型训练</h3>
              </div>
              <span className="text-xs text-gray-500">上次训练: {lastTrained}</span>
            </div>
            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* Left: Upload Area */}
              <div className="space-y-4">
                 <div 
                    className="border-2 border-dashed border-gray-300 rounded-lg p-8 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors relative group cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                 >
                    <svg className="w-10 h-10 text-gray-400 mb-3 group-hover:text-indigo-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                    <p className="text-sm text-gray-600 font-medium">点击添加/合并 Excel 数据</p>
                    <p className="text-xs text-gray-400 mt-1">上传新文件会自动合并到现有数据集</p>
                    <input 
                      ref={fileInputRef}
                      type="file" 
                      accept=".csv, .xlsx" 
                      onChange={handleFileParse}
                      className="hidden"
                    />
                 </div>
                 {allRecords.length > 0 && (
                    <div className="flex items-center justify-between bg-blue-50 p-3 rounded-lg border border-blue-100 animate-fade-in">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">📚</span>
                        <div>
                            <p className="text-sm font-medium text-blue-900">数据集状态</p>
                            <p className="text-xs text-blue-600">
                              共 {allRecords.length} 条记录 
                              {isModelReady ? '' : ' (数据已更新，请重新训练)'}
                            </p>
                        </div>
                      </div>
                      <button 
                        onClick={startRetraining}
                        disabled={isTraining || isModelReady}
                        className={`px-4 py-2 rounded-md text-white text-sm font-medium transition-all ${isTraining || isModelReady ? 'bg-gray-400 cursor-not-allowed opacity-80' : 'bg-indigo-600 hover:bg-indigo-700 shadow-md'}`}
                      >
                        {isTraining ? '训练中...' : isModelReady ? '模型最新' : '更新模型'}
                      </button>
                    </div>
                 )}
              </div>

              {/* Right: Terminal / Logs */}
              <div className="bg-gray-900 rounded-lg p-4 font-mono text-xs text-green-400 h-[200px] overflow-y-auto shadow-inner flex flex-col">
                <div className="mb-2 text-gray-500 border-b border-gray-700 pb-1">server@tongji-parking:~/lstm_engine $ tail -f training.log</div>
                {trainingLogs.length === 0 && <span className="text-gray-600 italic">// 等待指令...</span>}
                {trainingLogs.map((log, idx) => (
                  <div key={idx} className="mb-1 break-all border-l-2 border-transparent hover:border-green-600 pl-2">{log}</div>
                ))}
                <div ref={logsEndRef} />
              </div>
            </div>
          </div>

          {/* Raw Data Log (Excel View) */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-900">数据详情 (原始数据预览)</h3>
                <span className="text-xs text-gray-400 font-normal">仅展示筛选日期下的前100条记录</span>
              </div>
              <span className="text-xs px-2 py-1 bg-gray-100 rounded text-gray-600 font-mono">Filter: {selectedDate}</span>
            </div>
            <div className="overflow-x-auto max-h-[400px]">
              {displayedRecords.length > 0 ? (
                <table className="w-full text-xs text-left whitespace-nowrap">
                  <thead className="bg-gray-50 text-gray-500 sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3 font-medium">车牌号</th>
                      <th className="px-4 py-3 font-medium">车牌颜色</th>
                      <th className="px-4 py-3 font-medium">计费规则</th>
                      <th className="px-4 py-3 font-medium">入口岗亭</th>
                      <th className="px-4 py-3 font-medium">入场时间</th>
                      <th className="px-4 py-3 font-medium">出口岗亭</th>
                      <th className="px-4 py-3 font-medium">出场时间</th>
                      <th className="px-4 py-3 font-medium">停车时间</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {displayedRecords.slice(0, 100).map((record, idx) => (
                      <tr key={idx} className="hover:bg-blue-50 transition-colors">
                        <td className="px-4 py-2 font-mono text-gray-700 font-medium">{record.licensePlate}</td>
                        <td className="px-4 py-2 text-gray-600">{record.plateColor}</td>
                        <td className="px-4 py-2 text-gray-600">{record.billingRule}</td>
                        <td className="px-4 py-2 text-gray-600">{record.entryGate}</td>
                        <td className="px-4 py-2 text-blue-600">{record.entryTime}</td>
                        <td className="px-4 py-2 text-gray-600">{record.exitGate}</td>
                        <td className="px-4 py-2 text-gray-500">{record.exitTime}</td>
                        <td className="px-4 py-2 text-gray-500">{record.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-12 text-center text-gray-400 flex flex-col items-center">
                   <span className="text-3xl mb-2">📂</span>
                   {allRecords.length === 0 
                      ? "暂无数据加载，请先在上方上传 Excel 文件。" 
                      : `日期 ${selectedDate} 下没有找到匹配记录。请尝试切换日期。`}
                </div>
              )}
            </div>
          </div>
        </>
      ) : activeTab === 'reservations' ? (
        /* --- RESERVATION MANAGEMENT TAB --- */
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-200 bg-gray-50">
             <h3 className="text-lg font-bold text-gray-900">预约审核列表</h3>
             <p className="text-sm text-gray-500 mt-1">管理车主提交的停车位预约申请</p>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-100 text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 font-medium">申请状态</th>
                  <th className="px-6 py-3 font-medium">车主信息</th>
                  <th className="px-6 py-3 font-medium">车牌号码</th>
                  <th className="px-6 py-3 font-medium">目标车场</th>
                  <th className="px-6 py-3 font-medium">预计到达</th>
                  <th className="px-6 py-3 font-medium">提交时间</th>
                  <th className="px-6 py-3 font-medium text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reservations.length === 0 ? (
                    <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                            暂无预约申请
                        </td>
                    </tr>
                ) : (
                    reservations.map(res => (
                        <tr key={res.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                                    ${res.status === ReservationStatus.PENDING ? 'bg-yellow-100 text-yellow-800' : ''}
                                    ${res.status === ReservationStatus.APPROVED ? 'bg-green-100 text-green-800' : ''}
                                    ${res.status === ReservationStatus.REJECTED ? 'bg-red-100 text-red-800' : ''}
                                `}>
                                    {res.status === ReservationStatus.PENDING && '待审核'}
                                    {res.status === ReservationStatus.APPROVED && '已通过'}
                                    {res.status === ReservationStatus.REJECTED && '已拒绝'}
                                </span>
                            </td>
                            <td className="px-6 py-4">
                                <p className="font-medium text-gray-900">{res.userName}</p>
                                <p className="text-xs text-gray-500">{res.userPhone}</p>
                            </td>
                            <td className="px-6 py-4 font-mono text-gray-700">{res.userPlate}</td>
                            <td className="px-6 py-4 text-gray-600">{res.lotName}</td>
                            <td className="px-6 py-4 text-gray-600">{res.arrivalMinutes} 分钟后</td>
                            <td className="px-6 py-4 text-gray-400 text-xs">{res.createdAt}</td>
                            <td className="px-6 py-4 text-right space-x-2">
                                {res.status === ReservationStatus.PENDING && (
                                    <>
                                        <button 
                                            onClick={() => updateReservationStatus(res.id, ReservationStatus.APPROVED)}
                                            className="text-green-600 hover:text-green-800 font-medium text-xs border border-green-200 bg-green-50 px-3 py-1 rounded hover:bg-green-100 transition-colors"
                                        >
                                            通过
                                        </button>
                                        <button 
                                            onClick={() => updateReservationStatus(res.id, ReservationStatus.REJECTED)}
                                            className="text-red-600 hover:text-red-800 font-medium text-xs border border-red-200 bg-red-50 px-3 py-1 rounded hover:bg-red-100 transition-colors"
                                        >
                                            拒绝
                                        </button>
                                    </>
                                )}
                                {res.status !== ReservationStatus.PENDING && (
                                    <span className="text-gray-400 text-xs italic">已归档</span>
                                )}
                            </td>
                        </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* --- CUSTOMER SERVICE TAB --- */
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden h-[600px] flex flex-col">
            <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
               <h3 className="text-lg font-bold text-gray-900">在线客服系统</h3>
               <p className="text-sm text-gray-500">实时回复车主咨询 (包含 AI 自动回复监控)</p>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50">
               {chatMessages.map(msg => {
                   const isUser = msg.sender === 'user';
                   // Manager view: User Left, Everyone else (Manager/AI) Right
                   return (
                   <div key={msg.id} className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
                       <div className={`max-w-[70%] p-4 rounded-xl shadow-sm ${
                           isUser
                           ? 'bg-white border border-gray-200 text-gray-800 rounded-bl-none'
                           : msg.sender === 'ai' 
                                ? 'bg-purple-50 border border-purple-200 text-gray-800 rounded-br-none'
                                : 'bg-blue-600 text-white rounded-br-none' 
                       }`}>
                           <p className="text-sm">{msg.text}</p>
                           <p className={`text-[10px] mt-2 text-right ${msg.sender === 'manager' ? 'text-blue-200' : 'text-gray-400'}`}>
                               {new Date(msg.timestamp).toLocaleTimeString()} · 
                               {msg.sender === 'manager' ? '我' : msg.sender === 'ai' ? '🤖 智能回复' : '车主'}
                           </p>
                       </div>
                   </div>
                   );
               })}
               <div ref={chatEndRef} />
            </div>
            <div className="p-4 bg-white border-t border-gray-200">
               <form onSubmit={handleSendReply} className="flex gap-3">
                   <input 
                      type="text" 
                      className="flex-1 border border-gray-300 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="人工接入回复..."
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                   />
                   <button 
                     type="submit" 
                     className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 shadow-md"
                   >
                     发送
                   </button>
               </form>
            </div>
        </div>
      )}
    </div>
  );
};
