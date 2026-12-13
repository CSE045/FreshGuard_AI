import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import MyPantry from './pages/MyPantry'
import AddGrocery from './pages/AddGrocery'
import Barcode from './pages/Barcode'
import Receipt from './pages/Receipt'
import Voice from './pages/Voice'
import Expiring from './pages/Expiring'
import Recipes from './pages/Recipes'
import ShoppingList from './pages/ShoppingList'
import Analytics from './pages/Analytics'
import Notifications from './pages/Notifications'
import Profile from './pages/Profile'
import ProtectedRoute from './components/ProtectedRoute'

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="pantry" element={<MyPantry />} />
          <Route path="add-grocery" element={<AddGrocery />} />
          <Route path="barcode" element={<Barcode />} />
          <Route path="receipt" element={<Receipt />} />
          <Route path="voice" element={<Voice />} />
          <Route path="expiring" element={<Expiring />} />
          <Route path="expiring-soon" element={<Expiring />} />
          <Route path="recipes" element={<Recipes />} />
          <Route path="shopping-list" element={<ShoppingList />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Routes>
    </Router>
  )
}

export default App
