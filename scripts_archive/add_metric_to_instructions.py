import json
import re
import os

# Load ingredients.js and parse the dictionary
def load_densities():
    densities = {}
    try:
        # Try UTF-8 first, then fallback
        content = ""
        try:
            with open('ingredients.js', 'r', encoding='utf-8') as f:
                content = f.read()
        except UnicodeDecodeError:
            with open('ingredients.js', 'r', encoding='latin-1') as f:
                content = f.read()
                
        # Extract the object content
            match = re.search(r'const ingredientDensities = ({[\s\S]*?});', content)
            if match:
                json_str = match.group(1)
                # Fix JS object keys to be valid JSON (add quotes if missing) - though here they seem to have quotes
                # But JS allows trailing commas, JSON doesn't.
                # Let's do a simple line-by-line parse to be safe against JS syntax quirks
                for line in json_str.split('\n'):
                    line = line.strip()
                    if ':' in line:
                        key_part, val_part = line.split(':', 1)
                        key = key_part.strip().strip('"').strip("'")
                        val = val_part.strip().rstrip(',')
                        try:
                            densities[key.lower()] = float(val)
                        except ValueError:
                            pass
    except Exception as e:
        print(f"Error loading densities: {e}")
    
    print(f"Loaded {len(densities)} ingredients.")
    
    # Add manual fallbacks for things likely in recipes but maybe missing or renamed
    densities['avocado oil'] = 200
    densities['butter'] = 227
    densities['margarine'] = 227
    densities['shortening'] = 190
    densities['sugar'] = 200 # Granulated default
    densities['flour'] = 120 # AP default
    densities['water'] = 237
    densities['milk'] = 240
    
    return densities

DENSITIES = load_densities()

# Sort ingredients by length (descending) to match specific names first
SORTED_INGREDIENTS = sorted(DENSITIES.keys(), key=len, reverse=True)

def parse_quantity(qty_str):
    qty_str = qty_str.strip()
    try:
        if '-' in qty_str:
            # Range: take average? Or just lower bound? 
            # Instructions usually say "add 1 cup", not "add 1-2 cups".
            # But if it says "add 1/2 - 1 cup", we probably shouldn't convert it to a single number easily.
            # Let's skip ranges in instructions for safety, or handle them carefully.
            # Actually, let's try to handle simple ranges.
            parts = qty_str.split('-')
            if len(parts) == 2:
                return (parse_quantity(parts[0]) + parse_quantity(parts[1])) / 2
        
        if ' ' in qty_str:
            # Mixed number "1 1/2"
            parts = qty_str.split()
            val = 0
            for p in parts:
                val += parse_quantity(p)
            return val
            
        if '/' in qty_str:
            n, d = map(float, qty_str.split('/'))
            return n / d
            
        return float(qty_str)
    except:
        return 0

def get_grams(qty, unit, ingredient_name):
    ingredient_name = ingredient_name.lower()
    density = 0
    
    # Try exact match
    if ingredient_name in DENSITIES:
        density = DENSITIES[ingredient_name]
    else:
        # Try partial match from our sorted list
        for known_ing in SORTED_INGREDIENTS:
            if known_ing in ingredient_name:
                density = DENSITIES[known_ing]
                break
    
    if density == 0:
        # Fallbacks based on keywords
        if 'flour' in ingredient_name: density = 120
        elif 'sugar' in ingredient_name: density = 200
        elif 'butter' in ingredient_name: density = 227
        elif 'oil' in ingredient_name: density = 200
        elif 'water' in ingredient_name: density = 237
        elif 'milk' in ingredient_name: density = 240
        else: return None

    # Calculate grams
    unit = unit.lower()
    factor = 0
    if 'cup' in unit: factor = 1
    elif 'tablespoon' in unit or 'tbsp' in unit: factor = 1/16
    elif 'teaspoon' in unit or 'tsp' in unit: factor = 1/48
    
    if factor == 0: return None
    
    grams = qty * density * factor
    return int(round(grams))

def process_text(text):
    # Regex to find measurements
    # Matches: "2 cups", "1/2 cup", "1 1/2 tablespoons", "1-2 cups"
    # Followed optionally by "of"
    # Followed by text that we will check for ingredients
    
    pattern = r'(\d+(?:[\s/-]\d+)?(?:/\d+)?)\s*(cup|cups|tablespoon|tablespoons|tbsp|teaspoon|teaspoons|tsp)\s+(?:of\s+)?([a-zA-Z\s]+)'
    
    def replace_match(match):
        full_match = match.group(0)
        qty_str = match.group(1)
        unit = match.group(2)
        potential_ingredient = match.group(3)
        
        # Stop at punctuation or common connecting words to isolate the ingredient name
        # e.g. "2 cups flour into the bowl" -> "flour"
        # e.g. "1 cup sugar, and mix" -> "sugar"
        
        # Split by punctuation or common prepositions that end an ingredient phrase
        # This is a heuristic.
        # We will try to match the longest prefix of potential_ingredient against our DB.
        
        best_match_ing = None
        best_match_len = 0
        
        # Clean up potential ingredient string
        # Stop at comma, period, "and", "with", "into", "to"
        stop_pattern = r'[,.]|\s+(?:and|with|into|to|in|over|before)\s+'
        split_ing = re.split(stop_pattern, potential_ingredient)
        candidate_phrase = split_ing[0].strip()
        
        grams = None
        
        # Check if we can calculate grams for this candidate
        qty = parse_quantity(qty_str)
        if qty > 0:
            g = get_grams(qty, unit, candidate_phrase)
            if g:
                grams = g
        
        if grams:
            # Reconstruct the string
            # We only want to replace the measurement part, not the whole ingredient phrase if we can avoid it,
            # but the regex consumed the ingredient phrase.
            # Actually, let's just insert the (Xg) after the unit.
            
            # Re-build the match string with the gram insertion
            # match.group(1) is qty, match.group(2) is unit.
            # We want: "2 cups (240g) flour..."
            
            # We need to be careful not to double-insert if it's already there
            if f"({grams}g)" in full_match:
                return full_match
                
            return f"{qty_str} {unit} ({grams}g) {potential_ingredient}"
            
        return full_match

    # We need a smarter regex that doesn't consume the whole rest of the string
    # Let's match the measurement, then look ahead.
    
    # New strategy: Find all measurements.
    # For each, look at the text following it.
    
    # Regex for measurement only
    # Simplified regex
    meas_pattern = r'(\d[\d\s/.-]*?)\s*(cup|cups|tablespoon|tablespoons|tbsp|teaspoon|teaspoons|tsp)\b'
    
    # Debug: print text being processed
    if "cup" in text.lower():
        print(f"Processing: {text[:50]}...") 
    
    def sub_callback(m):
        qty_str = m.group(1)
        unit = m.group(2)
        
        # Look ahead in the original text to find the ingredient
        # We can't easily look ahead in a re.sub callback without the full string context easily.
        # But we can use the match object's end position if we iterate manually.
        return m.group(0) # Placeholder, we won't use re.sub directly like this
        
    # Let's iterate manually
    result = ""
    last_pos = 0
    
    for m in re.finditer(meas_pattern, text, re.IGNORECASE):
        start, end = m.span()
        result += text[last_pos:start]
        
        qty_str = m.group(1)
        unit = m.group(2)
        measurement_str = m.group(0)
        
        print(f"Found measurement: {measurement_str}") # Debug
        
        # Check if already converted (look ahead for parenthesis)
        # e.g. "2 cups (240g)"
        lookahead_chunk = text[end:end+20]
        if re.match(r'\s*\(\d+g\)', lookahead_chunk):
            result += measurement_str
            last_pos = end
            continue
            
        # Look ahead for ingredient
        # Skip "of "
        search_start = end
        if text[search_start:].lstrip().startswith('of '):
            search_start = text.find('of ', search_start) + 3
            
        # Grab next few words
        chunk = text[search_start:search_start+50]
        
        # Clean chunk to find ingredient
        # Stop at punctuation
        clean_chunk = re.split(r'[,.;:)]', chunk)[0]
        
        qty = parse_quantity(qty_str)
        grams = None
        if qty > 0:
            grams = get_grams(qty, unit, clean_chunk)
            
        if grams:
            result += f"{measurement_str} ({grams}g)"
        else:
            result += measurement_str
            
        last_pos = end
        
    result += text[last_pos:]
    return result

def main():
    with open('recipes.json', 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    count = 0
    
    # Handle both list structure (if flat) and category structure
    if isinstance(data, list):
        all_recipes = data
    elif 'categories' in data:
        all_recipes = []
        for cat in data['categories']:
            if 'recipes' in cat:
                all_recipes.extend(cat['recipes'])
    else:
        print("Unknown JSON structure")
        return

    print(f"Found {len(all_recipes)} recipes.")
    
    for recipe in all_recipes:
        if 'instructions' in recipe:
            new_instructions = []
            changed = False
            for step in recipe['instructions']:
                new_step = process_text(step)
                if new_step != step:
                    changed = True
                new_instructions.append(new_step)
            
            if changed:
                recipe['instructions'] = new_instructions
                count += 1
                
    with open('recipes.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
        
    print(f"Updated instructions in {count} recipes.")

if __name__ == '__main__':
    main()
