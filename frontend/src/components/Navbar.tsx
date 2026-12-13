import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Menu, Bell, User, LogOut, Leaf } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/AuthContext"
import { notificationService } from "@/services/notificationService"

interface NavbarProps {
  onMenuClick: () => void
}

const Navbar = ({ onMenuClick }: NavbarProps) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  useEffect(() => {
    const loadUnreadCount = async () => {
      if (!user?.id) {
        setUnreadCount(0)
        return
      }
      try {
        const count = await notificationService.getUnreadCount()
        setUnreadCount(count)
      } catch {
        // Silently ignore; the notifications page will surface real errors
      }
    }

    void loadUnreadCount()
    const refreshUnreadCount = () => void loadUnreadCount()
    const intervalId = window.setInterval(refreshUnreadCount, 45000)
    window.addEventListener("freshguard:notifications-updated", refreshUnreadCount)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener("freshguard:notifications-updated", refreshUnreadCount)
    }
  }, [user?.id])

  return (
    <header className="bg-white border-b border-green-200 sticky top-0 z-30">
      <div className="flex items-center justify-between px-4 lg:px-6 h-16">
        {/* Mobile menu button */}
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 text-green-600 hover:text-green-700 hover:bg-green-100 rounded-md"
        >
          <Menu className="w-6 h-6" />
        </button>

        {/* Logo - mobile */}
        <div className="lg:hidden flex items-center space-x-2">
          <Leaf className="w-6 h-6 text-green-600" />
          <span className="text-lg font-bold text-green-900">FreshGuard AI</span>
        </div>

        {/* Search bar - desktop */}
        <div className="hidden lg:flex flex-1 max-w-md mx-8">
          <input
            type="search"
            placeholder="Search items, recipes..."
            className="w-full px-4 py-2 border border-green-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>

        {/* Right side actions */}
        <div className="flex items-center space-x-2 lg:space-x-4">
          {/* Notifications */}
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={() => navigate('/notifications')}
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-bold text-white bg-red-500 rounded-full">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Button>

          {/* User menu */}
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setUserMenuOpen(!userMenuOpen)}
            >
              <User className="w-5 h-5" />
            </Button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-green-200 py-2 z-50">
                <a
                  href="/profile"
                  className="flex items-center px-4 py-2 text-sm text-green-700 hover:bg-green-50"
                >
                  <User className="w-4 h-4 mr-2" />
                  Profile
                </a>
                <a
                  href="/notifications"
                  className="flex items-center px-4 py-2 text-sm text-green-700 hover:bg-green-50"
                >
                  <Bell className="w-4 h-4 mr-2" />
                  Notifications
                </a>
                <hr className="my-2 border-green-200" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export { Navbar }
