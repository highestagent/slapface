import { STARTER_RECIPES, type StickerRecipe } from '../../shared/sticker';

interface RecipesDrawerProps {
  onApply: (recipe: StickerRecipe) => void;
}

export function RecipesDrawer({ onApply }: RecipesDrawerProps) {
  return (
    <aside className="drawer-panel">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">Starter Recipes</div>
          <div className="drawer-subtitle">Every recipe is 100% composable</div>
        </div>
      </div>

      <div className="drawer-scroll">
        <div className="recipe-list">
          {STARTER_RECIPES.map((recipe) => (
            <button
              key={recipe.id}
              type="button"
              className="recipe-card"
              onClick={() => onApply(recipe)}
            >
              <div className="recipe-head">
                <span className="block-name">{recipe.name}</span>
                <span className="recipe-tag">{recipe.category}</span>
              </div>
              <div className="block-desc">{recipe.tagline}</div>
              <div className="source-sub">
                {recipe.spec.shell.shape} · {recipe.spec.shell.finish} · {recipe.spec.layers.length}{' '}
                layers
              </div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
