import React, { useState, useEffect } from 'react';
import { DroneIcon, BellIcon, TractorIcon, SwitchIcon } from './icons';
import { useAppData } from '../hooks/useAppData';
import { NotificationsPanel } from './NotificationsPanel';
import { useLocalization } from '../i18n/LanguageProvider';
import { Button } from './Button';
import { LanguageToggle } from './LanguageToggle';

export const Header: React.FC = () => {
  const { role, currentUser, notifications, markNotificationsAsRead, switchRole } = useAppData();
  const { t } = useLocalization();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  
  const isFarmer = role === 'farmer';

  const farmerNotifications = isFarmer ? notifications.filter(n => n.farmerId === currentUser.id) : [];
  const unreadCount = farmerNotifications.filter(n => !n.read).length;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const toggleNotifications = () => {
      const currentlyOpen = isNotificationsOpen;
      setIsNotificationsOpen(!currentlyOpen);
      if (!currentlyOpen && unreadCount > 0) {
          markNotificationsAsRead();
      }
  }

  return (
    <header className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled ? 'bg-white/80 backdrop-blur-md shadow-sm border-b border-slate-200/50' : 'bg-transparent'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo Section */}
          <div className="flex items-center space-x-3 cursor-pointer group">
            <div className="relative">
                 <div className="absolute inset-0 bg-primary/20 rounded-full blur-md group-hover:blur-lg transition-all"></div>
                 <DroneIcon className="relative h-9 w-9 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:rotate-3" />
            </div>
            <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-none">AeroSpray</h1>
                <p className="text-[10px] font-semibold text-primary uppercase tracking-wider">Premium Services</p>
            </div>
          </div>

          {/* Actions Section */}
          <div className="flex items-center space-x-2 sm:space-x-4">
            <div className="hidden md:block">
                 <LanguageToggle />
            </div>
            
            {isFarmer && (
              <div className="relative">
                  <button 
                    onClick={toggleNotifications} 
                    className={`p-2.5 rounded-full transition-all duration-200 relative ${
                        isNotificationsOpen ? 'bg-primary/10 text-primary' : 'hover:bg-slate-100 text-slate-600'
                    }`}
                  >
                    <BellIcon className="h-6 w-6" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border-2 border-white"></span>
                      </span>
                    )}
                  </button>
                  {isNotificationsOpen && (
                    <NotificationsPanel notifications={farmerNotifications} onClose={() => setIsNotificationsOpen(false)} />
                  )}
              </div>
            )}
            
            <div className="flex items-center pl-2 sm:pl-4 sm:border-l border-slate-200 space-x-3">
                <div className={`hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    isFarmer ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-blue-50 text-blue-700 border border-blue-100'
                }`}>
                    {isFarmer ? <TractorIcon className="h-4 w-4" /> : <DroneIcon className="h-4 w-4" />}
                    <span>{isFarmer ? t('farmer') : t('provider')}</span>
                </div>
                <Button 
                    onClick={switchRole} 
                    variant="neutral" 
                    size="sm" 
                    className="!rounded-full !px-4"
                    leftIcon={<SwitchIcon className="w-4 h-4 transition-transform duration-500 hover:rotate-180" />}
                >
                    <span className="hidden sm:inline">{t('switchRole')}</span>
                    <span className="sm:hidden">Switch</span>
                </Button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};