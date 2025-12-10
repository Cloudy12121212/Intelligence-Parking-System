import React, { useState, useEffect, useRef } from 'react';
import { useParkingContext } from '../context/ParkingContext';
import { UserRole } from '../types';
import { saveApiKey, hasValidApiKey } from '../services/geminiService';

interface WelcomePageProps {
  onLoginSuccess: (role: UserRole) => void;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ onLoginSuccess }) => {
  const { chatMessages, sendMessage } = useParkingContext();
  
  // UI States
  const [showManagerLogin, setShowManagerLogin] = useState(false);
  const [showFeatureModal, setShowFeatureModal] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false); // New: API Key Modal
  const [showChat, setShowChat] = useState(false);
  
  // Login Form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // API Key Form
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keySaved, setKeySaved] = useState(false);

  // Chat Input
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Check if key exists on load
    setKeySaved(hasValidApiKey());
  }, []);

  useEffect(() => {
    if (showChat) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, showChat]);

  const handleManagerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username === 'admin' && password === 'tongji2025') {
      onLoginSuccess(UserRole.MANAGER);
    } else {
      setLoginError('账号或密码错误 (提示: admin / tongji2025)');
    }
  };

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (apiKeyInput.trim()) {
      saveApiKey(apiKeyInput.trim());
      setKeySaved(true);
      setShowKeyModal(false);
      alert("API Key 已保存，AI 功能已激活！");
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendMessage(chatInput, 'user');
    setChatInput('');
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white relative overflow-hidden font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Dynamic Background Elements */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-600/20 blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/20 blur-[120px] animate-pulse" style={{animationDelay: '2s'}}></div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-4">
            <img 
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Tongji_University_Logo.png/240px-Tongji_University_Logo.png" 
              alt="Tongji Logo" 
              className="h-10 w-10 sm:h-12 sm:w-12 object-contain brightness-0 invert opacity-90"
            />
            <div className="h-8 w-px bg-white/20 hidden sm:block"></div>
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
                <span className="text-white font-bold text-lg sm:text-xl">P</span>
              </div>
              <div className="flex flex-col">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight leading-none">同济智停</h1>
                <span className="text-[10px] sm:text-xs text-blue-200 font-medium tracking-wide">中观停车需求预测分析系统</span>
              </div>
            </div>
        </div>
        
        <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowKeyModal(true)}
              className={`p-2 rounded-full border transition-colors backdrop-blur-sm ${keySaved ? 'border-green-400/50 text-green-400 bg-green-400/10' : 'border-white/20 text-gray-300 hover:bg-white/10'}`}
              title="配置 API Key"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </button>
            <button 
              onClick={() => setShowFeatureModal(true)}
              className="hidden sm:block px-5 py-2 rounded-full border border-white/20 hover:bg-white/10 transition-colors text-sm font-medium backdrop-blur-sm"
            >
              功能介绍
            </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-[calc(100vh-200px)] px-4">
        <div className="text-center mb-12 animate-fade-in-up">
          <h2 className="text-4xl md:text-6xl font-extrabold mb-6 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-blue-100 to-blue-200">
            智驭未来，停泊无忧
          </h2>
          <p className="text-lg md:text-xl text-blue-200/80 max-w-2xl mx-auto font-light mb-4">
            基于 LSTM 神经网络与同济大学海量交通数据构建的下一代校园智慧停车管理平台。
          </p>
          {!keySaved && (
             <div onClick={() => setShowKeyModal(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-yellow-500/20 border border-yellow-500/50 text-yellow-200 text-sm cursor-pointer hover:bg-yellow-500/30 transition-colors">
               <span>⚠️ 检测到未配置 AI API Key，点击此处配置以启用智能功能</span>
             </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl animate-fade-in-up" style={{animationDelay: '0.2s'}}>
          
          {/* User Card */}
          <button 
            onClick={() => onLoginSuccess(UserRole.USER)}
            className="group relative bg-white/5 hover:bg-white/10 border border-white/10 hover:border-blue-400/50 rounded-3xl p-8 transition-all duration-300 backdrop-blur-md text-left flex flex-col justify-between h-[280px] hover:scale-[1.02] hover:shadow-2xl hover:shadow-blue-500/20"
          >
             <div>
               <div className="w-14 h-14 bg-blue-500/20 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-blue-500 transition-colors">
                  <span className="text-3xl">🚗</span>
               </div>
               <h3 className="text-2xl font-bold mb-2 text-white group-hover:text-blue-300 transition-colors">我是车主</h3>
               <p className="text-sm text-gray-400 group-hover:text-gray-200">
                 寻找同济嘉定校区空闲车位、查看实时拥堵预测、提交入校停车预约申请。
               </p>
             </div>
             <div className="flex items-center text-blue-400 font-medium text-sm group-hover:translate-x-2 transition-transform">
               进入系统 <span className="ml-2">→</span>
             </div>
          </button>

          {/* Manager Card */}
          <button 
            onClick={() => setShowManagerLogin(true)}
            className="group relative bg-white/5 hover:bg-white/10 border border-white/10 hover:border-indigo-400/50 rounded-3xl p-8 transition-all duration-300 backdrop-blur-md text-left flex flex-col justify-between h-[280px] hover:scale-[1.02] hover:shadow-2xl hover:shadow-indigo-500/20"
          >
             <div>
               <div className="w-14 h-14 bg-indigo-500/20 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-indigo-500 transition-colors">
                  <span className="text-3xl">📊</span>
               </div>
               <h3 className="text-2xl font-bold mb-2 text-white group-hover:text-indigo-300 transition-colors">我是管理者</h3>
               <p className="text-sm text-gray-400 group-hover:text-gray-200">
                 数据驾驶舱、上传训练数据、训练 LSTM 模型、审核预约、生成 AI 诊断报告。
               </p>
             </div>
             <div className="flex items-center text-indigo-400 font-medium text-sm group-hover:translate-x-2 transition-transform">
               进入后台 <span className="ml-2">→</span>
             </div>
          </button>

        </div>
      </main>

      {/* Footer Info */}
      <footer className="absolute bottom-6 left-0 right-0 text-center text-xs text-white/30 z-10">
        © 2025 Tongji University Smart Transport Lab | Powered by Google Gemini & Custom LSTM Engine
      </footer>

      {/* --- MANAGER LOGIN MODAL --- */}
      {showManagerLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-800 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden transform transition-all scale-100">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white">管理者安全验证</h3>
                <button onClick={() => setShowManagerLogin(false)} className="text-gray-400 hover:text-white">✕</button>
              </div>
              
              <form onSubmit={handleManagerLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1">账号</label>
                  <input 
                    type="text" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    placeholder="请输入管理员账号"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1">密码</label>
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    placeholder="请输入安全密码"
                  />
                </div>
                {loginError && (
                  <p className="text-red-400 text-xs bg-red-400/10 p-2 rounded">{loginError}</p>
                )}
                <button 
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg transition-all shadow-lg shadow-blue-900/50 mt-2"
                >
                  验证并登录
                </button>
              </form>
            </div>
            <div className="bg-slate-900/50 px-8 py-4 border-t border-slate-700 text-center">
              <p className="text-xs text-gray-500">仅限同济大学授权管理人员访问</p>
            </div>
          </div>
        </div>
      )}

      {/* --- API KEY MODAL (NEW) --- */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-800 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
             <div className="p-8">
               <div className="flex justify-between items-center mb-6">
                 <h2 className="text-xl font-bold text-white">配置 AI 服务密钥</h2>
                 <button onClick={() => setShowKeyModal(false)} className="text-gray-400 hover:text-white">✕</button>
               </div>
               
               <p className="text-gray-300 text-sm mb-4 leading-relaxed">
                 为了让应用可以在公共链接中运行，您需要提供自己的 Google Gemini API Key。密钥仅存储在您的浏览器本地，不会上传到任何服务器。
               </p>

               <form onSubmit={handleSaveKey} className="space-y-4">
                 <div>
                   <label className="block text-xs font-medium text-gray-400 mb-1">Gemini API Key</label>
                   <input 
                     type="password" 
                     value={apiKeyInput}
                     onChange={(e) => setApiKeyInput(e.target.value)}
                     className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-green-500 outline-none transition-all font-mono"
                     placeholder="AIzaSy..."
                   />
                 </div>
                 <div className="flex gap-2 text-xs text-gray-500">
                    <span>没有 Key?</span>
                    <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">点击前往 Google AI Studio 获取</a>
                 </div>
                 <button 
                   type="submit" 
                   className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg transition-all shadow-lg shadow-green-900/50"
                 >
                   保存并激活
                 </button>
               </form>
             </div>
          </div>
        </div>
      )}

      {/* --- FEATURE INTRO MODAL --- */}
      {showFeatureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white text-gray-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden">
             <div className="p-8 max-h-[80vh] overflow-y-auto">
               <div className="flex justify-between items-center mb-6">
                 <h2 className="text-2xl font-bold text-gray-900">关于同济智停</h2>
                 <button onClick={() => setShowFeatureModal(false)} className="text-gray-400 hover:text-gray-700 text-2xl">✕</button>
               </div>
               
               <div className="space-y-6">
                 <div className="flex gap-4">
                   <div className="w-12 h-12 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center text-2xl flex-shrink-0">📈</div>
                   <div>
                     <h4 className="font-bold text-lg mb-1">LSTM 深度预测</h4>
                     <p className="text-gray-600 text-sm leading-relaxed">利用长短期记忆网络 (LSTM) 对上传的历史停车数据进行训练，精准预测未来 24 小时的车位供需曲线，误差率低至 5%。</p>
                   </div>
                 </div>

                 <div className="flex gap-4">
                   <div className="w-12 h-12 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center text-2xl flex-shrink-0">🤖</div>
                   <div>
                     <h4 className="font-bold text-lg mb-1">Gemini AI 诊断</h4>
                     <p className="text-gray-600 text-sm leading-relaxed">内置 Google Gemini 生成式 AI 接口，一键生成专业的停车管理诊断报告，提供动态调度建议。</p>
                   </div>
                 </div>

                 <div className="flex gap-4">
                   <div className="w-12 h-12 rounded-lg bg-green-100 text-green-600 flex items-center justify-center text-2xl flex-shrink-0">🛡️</div>
                   <div>
                     <h4 className="font-bold text-lg mb-1">智能风控预约</h4>
                     <p className="text-gray-600 text-sm leading-relaxed">车主端预约系统与预测模型实时联动。当系统预测到某时段极度拥堵时，会自动拦截预约请求，引导分流。</p>
                   </div>
                 </div>
                 
                 <div className="flex gap-4">
                   <div className="w-12 h-12 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center text-2xl flex-shrink-0">📊</div>
                   <div>
                     <h4 className="font-bold text-lg mb-1">真实数据驱动</h4>
                     <p className="text-gray-600 text-sm leading-relaxed">支持 Excel 海量数据导入、清洗与解析，真实还原同济嘉定校区的停车场景，拒绝虚假模拟。</p>
                   </div>
                 </div>
               </div>
             </div>
             <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
               <button onClick={() => setShowFeatureModal(false)} className="text-blue-600 font-medium text-sm hover:underline">关闭介绍</button>
             </div>
          </div>
        </div>
      )}

      {/* --- LIVE CHAT WIDGET --- */}
      <div className="fixed bottom-6 right-6 z-40">
        {!showChat ? (
          <button 
            onClick={() => setShowChat(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-transform hover:scale-110"
          >
            <span className="text-2xl">💬</span>
          </button>
        ) : (
          <div className="bg-white text-gray-900 w-80 h-[500px] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in-up">
            <div className="bg-blue-600 p-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                <span className="font-bold text-sm">在线客服 (AI在线)</span>
              </div>
              <button onClick={() => setShowChat(false)} className="text-blue-200 hover:text-white">✕</button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-3">
              {chatMessages.map(msg => {
                // Determine alignment: User is Right, Everyone else (Manager/AI) is Left
                const isUser = msg.sender === 'user';
                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs shadow-sm flex gap-2 items-start ${
                      isUser
                        ? 'bg-blue-600 text-white rounded-br-none' 
                        : msg.sender === 'ai'
                            ? 'bg-purple-50 border border-purple-100 text-gray-800 rounded-bl-none'
                            : 'bg-white border border-gray-200 text-gray-700 rounded-bl-none'
                    }`}>
                      {/* Avatar for AI/Manager */}
                      {!isUser && (
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] flex-shrink-0 ${msg.sender === 'ai' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                              {msg.sender === 'ai' ? '🤖' : '👨‍💼'}
                          </div>
                      )}
                      
                      <div>
                         <p>{msg.text}</p>
                         {msg.sender === 'ai' && <p className="text-[9px] text-purple-400 mt-1">AI 智能回复</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendChat} className="p-3 bg-white border-t border-gray-100 flex gap-2">
              <input 
                type="text" 
                className="flex-1 bg-gray-100 border-none rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                placeholder="请输入您的问题..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
              />
              <button 
                type="submit" 
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3 text-xs font-bold transition-colors"
              >
                发送
              </button>
            </form>
          </div>
        )}
      </div>

    </div>
  );
};