import React, { useState } from 'react';
import { PARKING_LOTS } from '../constants';
import { predictAvailability } from '../services/predictionService';
import { useParkingContext } from '../context/ParkingContext';
import { ReservationStatus } from '../types';

export const UserView: React.FC = () => {
  const { addReservation } = useParkingContext();
  
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [arrivalIn, setArrivalIn] = useState<number>(30);
  const [predictedStatus, setPredictedStatus] = useState<'High' | 'Medium' | 'Low' | null>(null);
  
  // Form State
  const [formStep, setFormStep] = useState<'input' | 'processing' | 'success' | 'rejected'>('input');
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    plate: ''
  });
  const [rejectReason, setRejectReason] = useState('');

  const handlePredict = () => {
    const status = predictAvailability(arrivalIn);
    setPredictedStatus(status);
  };

  const handleOpenModal = (lotId: string) => {
    setSelectedLotId(lotId);
    setFormStep('input');
    setRejectReason('');
  };

  const handleSubmitBooking = () => {
    if (!selectedLotId || !formData.name || !formData.phone || !formData.plate) {
      alert("请填写完整信息");
      return;
    }

    setFormStep('processing');

    // 1. Simulate AI Risk Check delay
    setTimeout(() => {
        // 2. Logic: Check Prediction Model
        const prediction = predictAvailability(arrivalIn);
        const lot = PARKING_LOTS.find(l => l.id === selectedLotId);
        
        // --- RISK CONTROL LOGIC ---
        // If prediction is LOW (Congested) OR Lot is nearly full (>95%)
        const isFull = lot && (lot.currentOccupied / lot.capacity > 0.95);
        
        if (prediction === 'Low' || isFull) {
            setRejectReason(
                prediction === 'Low' 
                ? "根据中观停车模型预测，您到达时段该停车场将极度拥堵。" 
                : "当前停车场剩余车位已不足。"
            );
            setFormStep('rejected');
            return;
        }

        // 3. Pass Check -> Create Reservation
        addReservation({
            id: `RES-${Date.now()}`,
            lotId: selectedLotId,
            lotName: lot?.name || '未知车场',
            userName: formData.name,
            userPhone: formData.phone,
            userPlate: formData.plate,
            arrivalMinutes: arrivalIn,
            status: ReservationStatus.PENDING,
            createdAt: new Date().toLocaleString()
        });

        setFormStep('success');
    }, 1500);
  };

  const resetForm = () => {
    setSelectedLotId(null);
    setFormStep('input');
    setFormData({ name: '', phone: '', plate: '' });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      
      {/* Welcome & Quick Search */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-8 text-white shadow-lg">
        <h2 className="text-2xl font-bold mb-2">欢迎回到嘉定校区</h2>
        <p className="text-blue-100 mb-6">查看实时车位，提前规划行程。</p>
        
        <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/20">
          <label className="block text-sm font-medium text-blue-50 mb-2">预计到达时间 (分钟后)</label>
          <div className="flex gap-2">
            {[15, 30, 45, 60].map((min) => (
              <button
                key={min}
                onClick={() => { setArrivalIn(min); setPredictedStatus(null); }}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${
                  arrivalIn === min 
                    ? 'bg-white text-blue-600 shadow-sm' 
                    : 'bg-blue-800/50 text-blue-200 hover:bg-blue-800'
                }`}
              >
                {min} 分钟
              </button>
            ))}
            <button 
              onClick={handlePredict}
              className="px-6 py-2 bg-yellow-400 text-yellow-900 font-bold rounded-lg shadow-lg hover:bg-yellow-300 transition-colors"
            >
              预测路况
            </button>
          </div>
          {predictedStatus && (
             <div className={`mt-4 p-3 rounded-lg flex items-center gap-3 animate-fade-in ${
                 predictedStatus === 'Low' ? 'bg-red-500/20 border border-red-400/30' : 'bg-white/20'
             }`}>
               <span className="text-2xl">
                 {predictedStatus === 'Low' ? '⚠️' : predictedStatus === 'Medium' ? '🙂' : '😎'}
               </span>
               <div>
                 <p className="font-bold text-white">
                   {predictedStatus === 'Low' ? '预计车位紧张 (建议更换车场)' : predictedStatus === 'Medium' ? '车位适中' : '车位充足'}
                 </p>
                 <p className="text-xs text-blue-100">基于 LSTM 历史数据模型推算</p>
               </div>
             </div>
          )}
        </div>
      </div>

      {/* Lot Cards */}
      <div className="grid gap-4">
        {PARKING_LOTS.map((lot) => {
           const available = lot.capacity - lot.currentOccupied - lot.reserved;
           const percent = Math.round((lot.currentOccupied / lot.capacity) * 100);
           const isFull = percent > 95;

           return (
             <div key={lot.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-4 flex-1">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                    isFull ? 'bg-red-100 text-red-600' : percent > 70 ? 'bg-yellow-100 text-yellow-600' : 'bg-green-100 text-green-600'
                  }`}>
                    {available}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">{lot.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${isFull ? 'bg-red-500' : 'bg-green-500'}`} style={{width: `${percent}%`}}></div>
                      </div>
                      <span className="text-xs text-gray-500">{percent}% 已用</span>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => handleOpenModal(lot.id)}
                  disabled={isFull}
                  className={`px-6 py-2 rounded-lg text-sm font-medium transition-colors w-full sm:w-auto ${
                    isFull 
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                    : 'bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200'
                  }`}
                >
                  {isFull ? '已满' : '预约车位'}
                </button>
             </div>
           );
        })}
      </div>

      {/* Reservation Form Modal */}
      {selectedLotId && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl transform transition-all">
            
            {/* 1. INPUT STEP */}
            {formStep === 'input' && (
              <>
                <h3 className="text-lg font-bold text-gray-900 mb-1">预约车位信息填写</h3>
                <p className="text-sm text-gray-500 mb-4">
                  目标: <span className="font-semibold text-blue-600">{PARKING_LOTS.find(l => l.id === selectedLotId)?.name}</span>
                </p>

                <div className="space-y-3 mb-6">
                    <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">车主姓名</label>
                        <input 
                            type="text" 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder="请输入姓名"
                            value={formData.name}
                            onChange={e => setFormData({...formData, name: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">手机号码</label>
                        <input 
                            type="tel" 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder="用于接收通知"
                            value={formData.phone}
                            onChange={e => setFormData({...formData, phone: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">车牌号码</label>
                        <input 
                            type="text" 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none uppercase"
                            placeholder="例如：沪A88888"
                            value={formData.plate}
                            onChange={e => setFormData({...formData, plate: e.target.value})}
                        />
                    </div>
                </div>
                
                <div className="flex gap-3">
                  <button onClick={resetForm} className="flex-1 py-2.5 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50">取消</button>
                  <button onClick={handleSubmitBooking} className="flex-1 py-2.5 bg-blue-600 rounded-lg text-white font-bold hover:bg-blue-700 shadow-lg shadow-blue-200">提交申请</button>
                </div>
              </>
            )}

            {/* 2. PROCESSING STEP */}
            {formStep === 'processing' && (
                <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-900 font-medium">正在进行智能风控审核...</p>
                    <p className="text-xs text-gray-500 mt-1">分析未来 {arrivalIn} 分钟的车位供需趋势</p>
                </div>
            )}

            {/* 3. SUCCESS STEP */}
            {formStep === 'success' && (
                <div className="text-center py-6">
                    <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">✓</div>
                    <h3 className="text-xl font-bold text-gray-900">预约提交成功!</h3>
                    <p className="text-gray-500 text-sm mt-2 mb-6">管理员将尽快审核您的请求。</p>
                    <button onClick={resetForm} className="w-full py-2 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200">关闭</button>
                </div>
            )}

            {/* 4. REJECTED STEP */}
            {formStep === 'rejected' && (
                <div className="text-center py-6">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">✕</div>
                    <h3 className="text-lg font-bold text-gray-900">预约请求被系统拦截</h3>
                    <div className="bg-red-50 p-3 rounded-lg mt-4 text-left">
                        <p className="text-xs text-red-800 font-bold mb-1">拒绝原因：</p>
                        <p className="text-xs text-red-600 leading-relaxed">{rejectReason}</p>
                    </div>
                    <p className="text-gray-400 text-xs mt-4 mb-6">系统建议：请尝试预约校园其他空闲区域或错峰出行。</p>
                    <button onClick={resetForm} className="w-full py-2 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200">返回</button>
                </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
};