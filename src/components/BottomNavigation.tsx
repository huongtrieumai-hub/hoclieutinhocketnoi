import React from 'react';
import { GradeLevel, UserAccount, Lesson } from '../types';
import {
  Home,
  BookOpen,
  Bot,
  Star,
  User,
  ShieldCheck,
  LogIn,
  Award,
  Sparkles,
  Layers,
} from 'lucide-react';

interface Props {
  selectedGrade: GradeLevel | 'all';
  onSelectGrade: (grade: GradeLevel | 'all') => void;
  currentUser: UserAccount | null;
  onGoHome: () => void;
  onOpenLogin: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  starsEarned: number;
  activeLesson: Lesson | null;
  onSelectSection?: (sectionId: number) => void;
  isLoggedInAdmin: boolean;
}

export const BottomNavigation: React.FC<Props> = ({
  selectedGrade,
  onSelectGrade,
  currentUser,
  onGoHome,
  onOpenLogin,
  onOpenProfile,
  onOpenAdmin,
  starsEarned,
  activeLesson,
  onSelectSection,
  isLoggedInAdmin,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t-4 border-sky-400 shadow-2xl py-2 px-3 transition-all duration-300">
      <div className="max-w-6xl mx-auto flex items-center justify-around sm:justify-center sm:gap-6 md:gap-10">
        {/* 1. THẺ MENU: TRANG CHỦ / BÀI HỌC */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex flex-col items-center justify-center p-1.5 sm:px-4 sm:py-2 rounded-2xl hover:bg-sky-50 text-blue-600 hover:text-blue-800 transition cursor-pointer group shrink-0"
        >
          <div className="p-1 rounded-xl group-hover:scale-110 transition">
            <Home className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
          </div>
          <span className="text-[10px] sm:text-xs font-black tracking-tight mt-0.5">
            Trang Chủ
          </span>
        </button>

        {/* 2. THẺ MENU: ĐỔI KHỐI LỚP (Tất cả, 3, 4, 5) */}
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectGrade('all');
              onGoHome();
            }}
            className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-black transition cursor-pointer flex items-center gap-1 ${
              selectedGrade === 'all'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md scale-105'
                : 'text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            <span>Tất cả</span>
          </button>
          {([3, 4, 5] as GradeLevel[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                onSelectGrade(g);
                onGoHome();
              }}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-black transition cursor-pointer flex items-center gap-1 ${
                selectedGrade === g
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md scale-105'
                  : 'text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <span>Lớp {g}</span>
            </button>
          ))}
        </div>

        {/* 3. THẺ MENU: ROBOT AI TRỢ GIẢNG (Nếu đang học bài) HOẶC SAO TÍCH LŨY */}
        {activeLesson && onSelectSection ? (
          <button
            type="button"
            onClick={() => onSelectSection(5)}
            className="flex flex-col items-center justify-center p-1.5 sm:px-4 sm:py-2 rounded-2xl bg-sky-50 hover:bg-sky-100 text-blue-700 border-2 border-sky-300 transition cursor-pointer shrink-0 shadow-2xs hover:scale-105"
          >
            <div className="relative p-1">
              <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 animate-bounce" />
              <Sparkles className="w-3 h-3 text-cyan-500 absolute -top-1 -right-1" />
            </div>
            <span className="text-[10px] sm:text-xs font-black tracking-tight mt-0.5">
              Robot AI
            </span>
          </button>
        ) : (
          <div className="hidden xs:flex items-center gap-1 px-3 py-1.5 bg-sky-50 border-2 border-sky-200 rounded-2xl text-blue-800 text-xs font-black shrink-0">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400 animate-spin" />
            <span>{currentUser ? currentUser.stars : starsEarned} Sao</span>
          </div>
        )}

        {/* 4. THẺ MENU: QUẢN TRỊ VÀ TÀI KHOẢN */}
        {currentUser ? (
          <div className="flex items-center gap-1.5 shrink-0">
            {isLoggedInAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="flex flex-col items-center justify-center p-1.5 sm:px-4 sm:py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-2xl shadow-md transition cursor-pointer border border-sky-300"
                title="Bảng Quản Trị Hệ Thống"
              >
                <ShieldCheck className="w-5 h-5 text-sky-200" />
                <span className="text-[10px] sm:text-xs font-black">Quản Trị</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProfile}
              className="flex flex-col items-center justify-center p-1.5 sm:px-4 sm:py-2 rounded-2xl hover:bg-slate-100 text-slate-700 hover:text-blue-600 transition cursor-pointer group"
            >
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center text-sm shadow-2xs group-hover:scale-110 transition">
                {currentUser.avatar || '👤'}
              </div>
              <span className="text-[10px] sm:text-xs font-black tracking-tight mt-0.5 truncate max-w-[70px]">
                {currentUser.fullName?.split(' ').pop() || 'Hồ Sơ'}
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="flex flex-col items-center justify-center p-1.5 sm:px-4 sm:py-2 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white rounded-2xl shadow-md transition cursor-pointer hover:scale-105 shrink-0"
          >
            <LogIn className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[10px] sm:text-xs font-black">Đăng Nhập</span>
          </button>
        )}
      </div>
    </nav>
  );
};
