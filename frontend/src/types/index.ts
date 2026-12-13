export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface Item {
  id?: number;
  name: string;
  category?: string;
  brand?: string;
  barcode?: string;
  quantity: number;
  unit?: string;
  purchaseDate: string;
  expiryDate: string;
  expirySource?: 'ACTUAL' | 'ESTIMATED' | 'USER_ENTERED';
  expiryStatus?: 'EXPIRED' | 'EXPIRING_TODAY' | 'EXPIRING_SOON' | 'FRESH';
  daysRemaining?: number;
  price?: number;
  location?: string;
  userId: number;
  consumed?: boolean;
  wasted?: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  type: string;
  userId: number;
  email: string;
  name: string;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  notificationType: 'EXPIRED' | 'EXPIRING_TODAY' | 'EXPIRING_SOON';
  isRead: boolean;
  createdAt: string;
  itemId?: number;
  itemName?: string;
}

export interface ProductLookupResponse {
  barcode: string;
  productName: string | null;
  brand: string | null;
  category: string | null;
  quantity: string | null;
  imageUrl: string | null;
  foundInCache: boolean;
  message: string;
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
}

export interface Recipe {
  name: string;
  description: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  cookingTimeMinutes: number;
  difficulty: string;
  pantryIngredientsUsed: string[];
  expiringIngredientsUsed: string[];
  usesExpiringItems: boolean;
}

export interface RecipeResponse {
  recipes: Recipe[];
  message?: string;
  pantryEmpty: boolean;
  aiUnavailable: boolean;
}

export interface ShoppingListItem {
  id: number;
  itemName: string;
  category?: string;
  quantity: number;
  unit?: string;
  purchased: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingListItemRequest {
  itemName: string;
  category?: string;
  quantity: number;
  unit?: string;
}

export interface ShoppingSuggestion {
  itemName: string;
  category?: string;
  quantity: number;
  unit?: string;
  reason: string;
}

export interface AnalyticsMetricPoint {
  label: string;
  value: number;
}

export interface AnalyticsResponse {
  totalItemsAdded: number;
  consumedItems: number;
  wastedItems: number;
  activeItems: number;
  wastePercentage: number | null;
  estimatedMoneySaved: number | null;
  expiredItems: number;
  expiringToday: number;
  expiringWithin3Days: number;
  expiringWithin7Days: number;
  usageOverview: AnalyticsMetricPoint[];
  wasteTrend: AnalyticsMetricPoint[];
  categoryWaste: AnalyticsMetricPoint[];
  categoryDistribution: AnalyticsMetricPoint[];
  statusDistribution: AnalyticsMetricPoint[];
  recentItems: AnalyticsRecentItem[];
}

export interface AnalyticsRecentItem {
  id: number;
  name: string;
  quantity: number;
  category?: string;
  expiryDate: string;
  status: string;
}
