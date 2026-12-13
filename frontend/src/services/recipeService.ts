import api from './api'
import { RecipeResponse } from '../types'

export const recipeService = {
  async generateRecommendations(preference?: string): Promise<RecipeResponse> {
    const response = await api.post<RecipeResponse>('/recipes/recommendations', {
      preference: preference?.trim() || undefined,
    })
    return response.data
  },
}
