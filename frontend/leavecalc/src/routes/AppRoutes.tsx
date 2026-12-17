import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from '@pages/LandingPage/LandingPage';
import StatsPage from '@pages/AdminPage/StatsPage/StatsPage';
import FeedbackPage from '@pages/AdminPage/FeedbackPage/feedbackPage';
import NotFoundPage from '@pages/ErrorPage/ErrorPage';
import DictionariesPage from '@pages/AdminPage/DictionaryPage/DictionaryPage';
import AppVersionPage from '@pages/AdminPage/AppVersionPage/AppVersionPage';
import RecommendedSchedulePage from '@pages/AdminPage/RecommendedSchedulePage/RecommendedSchedulePage';
import UserStatsPage from '@pages/AdminPage/UserStatsPage/UserStatsPage';
import CalculationLogPage from '@pages/AdminPage/CalculationLogPage/CalculationLogPage';

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/admin/stats" element={<StatsPage />} />
        <Route path="/admin/users" element={<UserStatsPage />} />
        <Route path="/admin/feedback" element={<FeedbackPage />} />
        <Route path="/admin/dictionaries" element={<DictionariesPage />} />
        <Route path="/admin/app-versions" element={<AppVersionPage />} />
        <Route path="/admin/recommended-schedules" element={<RecommendedSchedulePage />} />
        <Route path="/admin/calculation-logs" element={<CalculationLogPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
