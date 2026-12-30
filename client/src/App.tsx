import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { GameDetails } from './pages/GameDetails';
import { Home } from './pages/Home';
import { Play } from './pages/Play';
import { Library } from './pages/Library';
import { NotFound } from './pages/NotFound';
import { CreateRoom } from './pages/CreateRoom';
import { JoinRoom } from './pages/JoinRoom';
import { Room } from './pages/Room';
import { Profile } from './pages/Profile';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="games" element={<Library />} />
        <Route path="games/:slug" element={<GameDetails />} />
        <Route path="play/:slug" element={<Play />} />
        <Route path="create" element={<CreateRoom />} />
        <Route path="join" element={<JoinRoom />} />
        <Route path="join/:code" element={<JoinRoom />} />
        <Route path="room/:code" element={<Room />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
