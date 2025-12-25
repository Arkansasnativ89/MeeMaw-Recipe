import re
import json

def parse_volume(vol_str):
    """Convert volume string to cups."""
    # Remove parenthetical info to avoid confusion like "8 tablespoons (1/2 cup)"
    # But keep it if the whole string is in parens? No, usually it's supplementary.
    vol_str = re.sub(r'\(.*?\)', '', vol_str)
    
    vol_str = vol_str.lower().replace('table­spoons', 'tablespoons').replace('table­spoon', 'tablespoon').replace('tea­spoons', 'teaspoons').replace('tea­spoon', 'teaspoon')
    
    # Handle ranges "140 to 170" -> take average
    if ' to ' in vol_str:
        parts = vol_str.split(' to ')
        try:
            v1 = parse_volume(parts[0])
            v2 = parse_volume(parts[1])
            return (v1 + v2) / 2
        except:
            pass

    # Normalize units
    if 'cup' in vol_str:
        unit_factor = 1.0
    elif 'tablespoon' in vol_str or 'tbsp' in vol_str:
        unit_factor = 1/16.0
    elif 'teaspoon' in vol_str or 'tsp' in vol_str:
        unit_factor = 1/48.0
    else:
        return None

    # Extract number
    match = re.match(r'([\d\s/.]+)', vol_str)
    if match:
        num_str = match.group(1).strip()
        try:
            if '/' in num_str:
                n, d = map(float, num_str.split('/'))
                val = n/d
            elif ' ' in num_str:
                parts = num_str.split()
                val = 0
                for p in parts:
                    if '/' in p:
                        n, d = map(float, p.split('/'))
                        val += n/d
                    else:
                        val += float(p)
            else:
                val = float(num_str)
            return val * unit_factor
        except:
            return None
    return None

def parse_grams(gram_str):
    """Convert gram string to float."""
    # Handle ranges "140 to 170" -> take average
    if ' to ' in gram_str:
        parts = gram_str.split(' to ')
        try:
            g1 = float(parts[0])
            g2 = float(parts[1])
            return (g1 + g2) / 2
        except:
            pass
            
    match = re.search(r'(\d+)', gram_str)
    if match:
        return float(match.group(1))
    return None

def main():
    densities = {}
    
    with open('ingredient_data.txt', 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line: continue
            
            # Split by tab
            parts = line.split('\t')
            if len(parts) < 3:
                continue
                
            name = parts[0].strip()
            vol_str = parts[1].strip()
            gram_str = parts[2].strip()
            
            cups = parse_volume(vol_str)
            grams = parse_grams(gram_str)
            
            if cups and grams and cups > 0:
                density = grams / cups # Grams per 1 cup
                densities[name.lower()] = round(density)

    # Output as JS object
    print("const ingredientDensities = {")
    for name, density in sorted(densities.items()):
        print(f'    "{name}": {density},')
    print("};")

if __name__ == "__main__":
    main()
