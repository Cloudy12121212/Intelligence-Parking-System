
import React from 'react';
import { UserRole } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  currentRole: UserRole | null;
  onLogout: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, currentRole, onLogout }) => {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Tongji University Logo */}
            <img 
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Tongji_University_Logo.png/240px-Tongji_University_Logo.png" 
              alt="Tongji University" 
              className="h-10 w-10 object-contain opacity-90 hover:opacity-100 transition-opacity"
            />
            
            {/* Vertical Divider */}
            <div className="h-8 w-px bg-gray-200 hidden sm:block"></div>
            
            {/* App Branding */}
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 w-8 h-8 rounded-lg flex items-center justify-center shadow-blue-200 shadow-md">
                <span className="text-white font-bold text-lg">P</span>
              </div>
              <div className="flex flex-col">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-gray-900 leading-none">同济智停</h1>
                <span className="text-[10px] sm:text-xs text-gray-500 font-medium tracking-wide">中观停车需求预测分析系统</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
             {currentRole && (
               <span className="text-sm text-gray-500 font-medium bg-gray-100 px-3 py-1 rounded-full">
                 当前身份: {currentRole === UserRole.MANAGER ? '管理员' : '车主'}
               </span>
             )}
             <button
              onClick={onLogout}
              className="text-sm text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-md transition-colors"
             >
               退出登录
             </button>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
      <footer className="bg-white border-t border-gray-200 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-gray-400">
          © 2025 Tongji University Smart Transport Lab. Powered by LSTM Neural Networks.
        </div>
      </footer>
    </div>
  );
};

export default Layout;
