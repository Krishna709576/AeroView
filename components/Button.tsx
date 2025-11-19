import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger' | 'neutral' | 'ghost';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-medium rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-200 transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';

  const variantClasses = {
    primary: 'bg-gradient-to-r from-primary to-emerald-500 text-white shadow-lg shadow-primary/30 hover:shadow-primary/40 hover:to-emerald-600 focus:ring-primary',
    secondary: 'bg-white text-primary border border-slate-200 hover:border-primary/30 hover:bg-primary-surface focus:ring-primary',
    danger: 'bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 focus:ring-red-500 border border-transparent hover:border-red-200',
    neutral: 'bg-slate-100 text-slate-700 hover:bg-slate-200 focus:ring-slate-400',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 focus:ring-slate-300',
  };

  const sizeClasses = {
    xs: 'px-2.5 py-1.5 text-xs',
    sm: 'px-4 py-2 text-sm',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-base',
  };

  const classes = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`;

  return (
    <button className={classes} disabled={disabled} {...props}>
      {leftIcon && <span className={`mr-2 ${size === 'xs' ? '-ml-0.5' : '-ml-1'}`}>{leftIcon}</span>}
      <span>{children}</span>
      {rightIcon && <span className={`ml-2 ${size === 'xs' ? '-mr-0.5' : '-mr-1'}`}>{rightIcon}</span>}
    </button>
  );
};