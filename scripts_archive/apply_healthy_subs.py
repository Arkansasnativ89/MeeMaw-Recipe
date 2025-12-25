import json
import re
import os

def apply_replacements(text):
    # Replacements list
    # Using regex for case insensitive replacement
    # We use specific casing for the replacement as requested.
    replacements = [
        (r"(?i)Vegetable oil", "Avocado oil"),
        (r"(?i)Canola oil", "Avocado oil"),
        (r"(?i)Safflower oil", "Avocado oil"),
        (r"(?i)Margarine", "Butter"),
        # Use word boundaries for Oleo to avoid matching parts of words like 'Napoleon'
        (r"(?i)\bOleo\b", "Butter")
    ]
    
    new_text = text
    for pattern, replacement in replacements:
        new_text = re.sub(pattern, replacement, new_text)
        
    return new_text

def main():
    file_path = 'recipes.json'
    
    if not os.path.exists(file_path):
        print(f"Error: {file_path} not found.")
        return

    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
    except Exception as e:
        print(f"Error reading {file_path}: {e}")
        return

    # Update metadata
    if 'metadata' in data:
        data['metadata']['version'] = "4.1 - Healthy Heirloom Edition"
        print("Updated version to 4.1 - Healthy Heirloom Edition")

    # Process recipes
    count = 0
    if 'categories' in data:
        for category in data['categories']:
            if 'recipes' in category:
                for recipe in category['recipes']:
                    # Update ingredients
                    if 'ingredients' in recipe:
                        new_ingredients = []
                        for ing in recipe['ingredients']:
                            new_ingredients.append(apply_replacements(ing))
                        recipe['ingredients'] = new_ingredients
                    
                    # Update instructions
                    if 'instructions' in recipe:
                        new_instructions = []
                        for inst in recipe['instructions']:
                            new_instructions.append(apply_replacements(inst))
                        recipe['instructions'] = new_instructions
                    
                    count += 1

    print(f"Processed {count} recipes.")

    try:
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2)
        print(f"Saved changes to {file_path}")
    except Exception as e:
        print(f"Error writing {file_path}: {e}")

if __name__ == "__main__":
    main()
