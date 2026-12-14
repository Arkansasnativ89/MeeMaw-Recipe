# MeeMaw Carle's Recipe Book

A digital cookbook preserving the treasured recipes of Alma Finken Carle, with recipes passed down from Clara Keller Finken, Caroline Nagel, Lizzie Walters, and family friends.

## Site layout

The site at the root is the rebuilt recipe book. The first version is kept, unchanged, under `original/`.

- `index.html`, `recipes.html`, `recipe.html`, `memories.html`, `memorandum.html` - the pages
- `data/recipes.json` - generated from `archive/documentation/Alma_Carle_Cookbook.txt` by `node scripts/build-data.mjs`; hand corrections go in `scripts/overrides.mjs`
- `scans/`, `photos/`, `img/` - web copies built by `node scripts/build-scans.mjs` and `node scripts/build-brand.mjs`; the originals in `MeeMaw Recipe Book Image File/`, `assets/` and `carle-crest.PNG` are never modified
- `lib/kitchen.js` - batch scaling and gram weights; tests run with `node --test lib/kitchen.test.mjs`
- `original/` - the first version of the site, served at `/original/`

The sections below describe the original site.

## About This Collection

These recipes were compiled by Wilfred Carle on April 8, 1995. Many have been modified to use:
- Egg substitutes instead of eggs
- Vegetable oils instead of lard, shortening, or animal fats
- Adjusted for taste preferences

## Features

- 📖 **112 Family Recipes** organized by category
- 🔍 **Smart Search** - Search by name, ingredient, or category
- 🏷️ **Category Filters** - Browse by Appetizers, Desserts, Main Dishes, Salads, Soups, and more
- 📱 **Responsive Design** - Works beautifully on desktop, tablet, and mobile
- 🖨️ **Print-Friendly** - Print individual recipes with original cookbook pages
- ⚡ **Interactive Modal** - Click any recipe card to view full details with batch size adjustment
- 📏 **Batch Scaling** - Adjust recipe quantities (¼x, ½x, 1x, 2x, 3x)
- 📷 **Family Memories** - Auto-scrolling carousel with 23 family photos
- 📖 **Original Pages** - View scanned pages from the original cookbook

## Categories

- **Appetizers** - Marinated Peppers, Mushroom and Nut Pate, English Muffin Pizzas
- **Desserts** - Pies (Apple, Pumpkin, Lemon Meringue, etc.), Frosted Pineapple Squares
- **Main Dishes** - Pizza, Fettuccine Primavera, Spaghetti Portofino, Stuffed Shells
- **Salads** - Bean Salad, Oriental Salad, Jello Salads
- **Soups** - Chili, Carrot Soup, Hearty Chowder
- **Sauces** - Tomato Sauce, Cocktail Sauce, Bechamel Sauce
- **Baking** - Pie Crusts, Pizza Dough, Sweet Dough
- **Cookies** - Sugar Cookies
- **Side Dishes** - Royal Rice
- **Snacks** - Roasted Nuts

## How to Use

1. Open `index.html` in any modern web browser
2. Use the search box to find recipes by name or ingredient
3. Filter by category using the dropdown menu
4. Click on any recipe card to view full ingredients and instructions
5. Press ESC or click the X to close the recipe detail view

## Files

- `index.html` - Main webpage
- `styles.css` - Styling and layout (Dark emerald theme)
- `script.js` - Interactive functionality and batch scaling
- `recipes.json` - Streamlined recipe data (112 recipes, 3,203 lines)
- `README.md` - This file
- `assets/` - 23 family photos for the memories carousel
- `MeeMaw Recipe Book Image File/` - Scanned original cookbook pages
- `archive/` - Development files, backups, and documentation
- `scripts_archive/` - Historical recipe processing scripts

## Project Organization

### Active Files
All production files are in the root directory for easy access and deployment.

### Archive Folder
The `archive/` folder contains:
- **conversion_scripts/** - Python/PowerShell scripts used during development
- **backups/** - Previous versions of recipes.json and script.js
- **documentation/** - Development notes, templates, and the original cookbook text
- **old_versions/** - Obsolete or experimental code files

See `archive/README.md` for details about archived content.

## Recipe Highlights

### Family Favorites
- **Karo Nut Pie** - Wilfred Carle's favorite pie!
- **Cherry Pie Filling** - A favorite of Alma Finken Carle
- **Little English Muffin Pizza** - Drew Carle's favorite appetizer
- **Sugar Cookies** - Recipe used by Alma when the children were small (1950's)

### Special Sources
- Spaghetti Portofino - Original recipe from Cozumel, Mexico (Ed & Mary Carle)
- Turkey Sausage - Created by Wilfred F. and Alma Finken Carle
- Oriental Salad - Popular family gathering dish

## Technical Details

- Pure HTML, CSS, and JavaScript (no frameworks required)
- All recipes stored in JSON format for easy editing
- Mobile-responsive grid layout
- Accessible keyboard navigation
- Print stylesheet included

## Future Enhancements

Consider adding:
- Recipe ratings and favorites
- Shopping list generator
- Recipe notes and modifications
- Photo upload capability
- Share/export individual recipes
- Nutritional information

## Preserving Family Heritage

This digital cookbook honors the legacy of:
- **Alma Finken Carle** - Primary recipe collector
- **Clara Keller Finken** - Alma's mother
- **Caroline Nagel** - Wilfred's grandmother
- **Lizzie Walters** - Wilfred's grandmother
- Family friends who shared their treasured recipes

---

**Created with ❤️ to preserve family culinary traditions**
