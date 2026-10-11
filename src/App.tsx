import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import { RoomHeaderProvider } from './components/RoomHeaderContext';
import LandingPage from './pages/LandingPage';
import RoomPage from './pages/RoomPage';

const App = () => (
  <RoomHeaderProvider>
    <AppLayout>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/room/:roomCode" element={<RoomPage />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AppLayout>
  </RoomHeaderProvider>
);

export default App;
