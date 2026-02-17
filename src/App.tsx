import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { CalendarPage } from './pages/CalendarPage';
import { DeadlinesPage } from './pages/DeadlinesPage';
import { StudentsPage } from './pages/StudentsPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SportsPage } from './pages/SportsPage';
import { FinancesPage } from './pages/FinancesPage';
import { FinancesComparePage } from './pages/FinancesComparePage';
import { WeeklyStatsPage } from './pages/WeeklyStatsPage';

const App: React.FC = () => {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/stats-by-weeks" element={<WeeklyStatsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/deadlines" element={<DeadlinesPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/sports" element={<SportsPage />} />
        <Route path="/finances" element={<FinancesPage />} />
        <Route path="/finances-compare" element={<FinancesComparePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppLayout>
  );
};

export default App;


