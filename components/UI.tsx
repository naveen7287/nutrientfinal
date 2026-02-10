
import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  fullWidth = false, 
  className = '', 
  ...props 
}) => {
  const baseStyles = "relative inline-flex items-center justify-center px-6 py-3 font-semibold transition-all duration-200 active:scale-95 rounded-2xl disabled:opacity-50 disabled:pointer-events-none";
  const variants = {
    primary: "bg-emerald-500 text-white shadow-lg shadow-emerald-200 hover:bg-emerald-600",
    secondary: "bg-amber-500 text-white shadow-lg shadow-amber-200 hover:bg-amber-600",
    outline: "border-2 border-emerald-500 text-emerald-600 hover:bg-emerald-50",
    ghost: "text-slate-600 hover:bg-slate-100"
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const Card: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = '' }) => (
  <div className={`glass rounded-3xl p-6 shadow-sm border border-white/40 ${className}`}>
    {children}
  </div>
);

export const MacroBadge: React.FC<{ label: string, value: string, color: string }> = ({ label, value, color }) => (
  <div className="flex flex-col items-center">
    <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-1 ${color}`}>
      <span className="text-xs font-bold text-white uppercase">{label[0]}</span>
    </div>
    <span className="text-sm font-bold text-slate-700">{value}</span>
    <span className="text-[10px] text-slate-400 uppercase tracking-wider">{label}</span>
  </div>
);

export const SectionHeader: React.FC<{ title: string, subtitle?: string }> = ({ title, subtitle }) => (
  <div className="mb-4">
    <h2 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h2>
    {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
  </div>
);
