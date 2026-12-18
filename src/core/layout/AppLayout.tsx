
import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { lovService, getDefaultLovConfig } from '../../services/lovService';
import { MasterLovConfig } from '../../models/visa';
import { DataCacheProvider } from '../../context/DataCacheContext';

export interface VisaOutletContext {
  selectedStation: string;
  setSelectedStation: (station: string) => void;
  lovs: MasterLovConfig;
}

export const AppLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedStation, setSelectedStation] = useState<string>('All Stations');
  const [lovs, setLovs] = useState<MasterLovConfig>(getDefaultLovConfig);

  useEffect(() => {
    return lovService.subscribe(setLovs);
  }, []);

  return (
    <DataCacheProvider>
      <div className="flex h-screen w-screen overflow-hidden bg-[#082B55] font-sans text-slate-900">

        {/* DESKTOP SIDEBAR */}
        <aside className="hidden shrink-0 lg:flex">
          <Sidebar />
        </aside>

        {/* MOBILE SIDEBAR OVERLAY */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close navigation menu"
              className="fixed inset-0 bg-[#061A33]/70 backdrop-blur-sm"
              onClick={() => setMobileSidebarOpen(false)}
            />

            <div className="relative z-10 flex h-full shadow-2xl">
              <Sidebar
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </div>
          </div>
        )}

        {/* MAIN CONTENT AREA */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F1F5FB]">

          {/* TOP HEADER */}
          <Header
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            selectedStation={selectedStation}
            onSelectStation={setSelectedStation}
            stations={lovs.stations}
          />

          {/* PAGE CONTENT */}
          <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-[#F1F5FB] p-4 sm:p-5 lg:p-5">
            <Outlet
              context={{
                selectedStation,
                setSelectedStation,
                lovs,
              } satisfies VisaOutletContext}
            />
          </main>

        </div>
      </div>
    </DataCacheProvider>
  );
};
