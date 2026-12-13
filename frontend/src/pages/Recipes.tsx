import { useEffect, useState } from "react"
import { Clock, Sparkles, Utensils } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/AuthContext"
import { recipeService } from "@/services/recipeService"
import { Recipe, RecipeResponse } from "@/types"

function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <Card className="border-green-200">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-green-900">{recipe.name}</CardTitle>
            <CardDescription className="mt-2 text-green-600">{recipe.description}</CardDescription>
          </div>
          {recipe.usesExpiringItems && (
            <span className="flex-shrink-0 rounded-full bg-orange-100 px-2 py-1 text-xs font-semibold text-orange-800">
              Uses expiring items
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 text-sm text-green-700">
          <span className="flex items-center"><Clock className="mr-1 h-4 w-4" />{recipe.cookingTimeMinutes} min</span>
          <span>Difficulty: {recipe.difficulty}</span>
        </div>
        <div>
          <h4 className="font-semibold text-green-900">Ingredients</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-green-700">
            {recipe.ingredients.map((ingredient) => (
              <li key={`${recipe.name}-${ingredient.name}`}>{ingredient.quantity} {ingredient.name}</li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-semibold text-green-900">Steps</h4>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-green-700">
            {recipe.steps.map((step, index) => <li key={`${recipe.name}-step-${index}`}>{step}</li>)}
          </ol>
        </div>
        <div className="border-t border-green-100 pt-3 text-sm text-green-700">
          <p><span className="font-semibold text-green-900">Pantry ingredients:</span> {recipe.pantryIngredientsUsed.join(", ")}</p>
          {recipe.expiringIngredientsUsed.length > 0 && (
            <p className="mt-1 text-orange-700"><span className="font-semibold">Prioritizes expiring:</span> {recipe.expiringIngredientsUsed.join(", ")}</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Recipes() {
  const { user } = useAuth()
  const [preference, setPreference] = useState("")
  const [result, setResult] = useState<RecipeResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const generateRecipes = async () => {
    if (!user?.id || loading) return

    try {
      setLoading(true)
      setError("")
      const data = await recipeService.generateRecommendations(preference)
      setResult(data)
      if (data.aiUnavailable) setError("We couldn't generate recipes right now. Please try again.")
    } catch {
      setResult(null)
      setError("We couldn't generate recipes right now. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">AI Recipe Suggestions</h1>
        <p className="text-green-600">Get personalized recipes based on your pantry items</p>
      </div>

      <Card className="border-green-200">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row">
            <Input
              value={preference}
              onChange={(event) => setPreference(event.target.value)}
              placeholder="What would you like to cook?"
              className="flex-1 border-green-300"
              aria-label="Recipe preference"
            />
            <Button onClick={() => void generateRecipes()} disabled={loading || !user?.id} className="bg-green-600 hover:bg-green-700">
              <Sparkles className="w-4 h-4 mr-2" />
              {loading ? "Generating Recipes..." : "Generate Recipes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading && <Card className="border-green-200"><CardContent className="flex items-center justify-center gap-2 py-10 text-green-600"><Sparkles className="h-5 w-5" />Generating recipes...</CardContent></Card>}
      {!loading && error && <div className="rounded border border-red-300 bg-red-50 p-3 text-red-700">{error}</div>}
      {!loading && !error && result?.pantryEmpty && (
        <Card className="border-green-200"><CardContent className="flex flex-col items-center py-10 text-center text-green-600"><Utensils className="mb-3 h-8 w-8" />Add groceries to your pantry to get personalized recipe recommendations.</CardContent></Card>
      )}
      {!loading && !error && result && result.recipes.length > 0 && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {result.recipes.map((recipe) => <RecipeCard key={recipe.name} recipe={recipe} />)}
        </div>
      )}
    </div>
  )
}

export default Recipes
