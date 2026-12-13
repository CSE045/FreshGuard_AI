import { Link, useLocation } from "react-router-dom"
import { 
  Home, 
  Package, 
  Plus, 
  Scan, 
  Receipt, 
  Mic, 
  Clock, 
  ChefHat, 
  ShoppingCart, 
  BarChart3, 
  Bell, 
  User,
  X,
  Leaf
} from "lucide-react"
import { cn } from "@/lib/utils"

const navItems = [
  { icon: Home, label: "Dashboard", path: "/dashboard" },
  { icon: Package, label: "My Pantry", path: "/pantry" },
  { icon: Plus, label: "Add Grocery", path: "/add-grocery" },
  { icon: Scan, label: "Barcode Scan", path: "/barcode" },
  { icon: Receipt, label: "Receipt Scan", path: "/receipt" },
  { icon: Mic, label: "Voice Input", path: "/voice" },
  { icon: Clock, label: "Expiring Soon", path: "/expiring-soon" },
  { icon: ChefHat, label: "Recipes", path: "/recipes" },
  { icon: ShoppingCart, label: "Shopping List", path: "/shopping-list" },
  { icon: BarChart3, label: "Analytics", path: "/analytics" },
  { icon: Bell, label: "Notifications", path: "/notifications" },
  { icon: User, label: "Profile", path: "/profile" },
]

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
  const location = useLocation()

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-green-50 to-white border-r border-green-200 transform transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between p-6 border-b border-green-200">
            <Link to="/dashboard" className="flex items-center space-x-2">
              <Leaf className="w-8 h-8 text-green-600" />
              <span className="text-xl font-bold text-green-900">FreshGuard AI</span>
            </Link>
            <button
              onClick={onClose}
              className="lg:hidden text-green-600 hover:text-green-700"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => onClose()}
                  className={cn(
                    "flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-green-600 text-white"
                      : "text-green-700 hover:bg-green-100"
                  )}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-green-200">
            <div className="bg-green-100 rounded-lg p-4">
              <p className="text-sm font-medium text-green-900 mb-1">
                Reduce Food Waste
              </p>
              <p className="text-xs text-green-600">
                Track, manage, and optimize your pantry to save money and the planet.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

export { Sidebar }
