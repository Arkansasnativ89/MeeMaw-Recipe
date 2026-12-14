// Hand corrections applied on top of the automatic parse in build-data.mjs.
// Keyed by the slug of the heading as it appears in the 1995 text.
//
//   title / slug / category / yield  - replace the derived value
//   scans   - explicit scan filenames, in page order
//   noteKey - slug used to look up the note and page number in the front matter
//   blocks(blocks, pre) - rebuild the original blocks (for odd layouts)
//   patch(recipe) - last-step edits to the finished recipe
//   skip    - drop a heading that is not a recipe

const eachStep = (recipe, fn) => {
  for (const s of recipe.kitchen.steps) s.steps = s.steps.map(fn);
};
const item = (recipe, re) => recipe.kitchen.groups.flatMap((g) => g.items).find((i) => re.test(i.item));

const oneEgg = (r) => eachStep(r, (t) => t.replace('Beat the eggs until light.', 'Beat the egg well.'));

export const OVERRIDES = {
  'cinnamon-rolls-can-be-used-for-coffee-cakes-fruit-rolls-etc': {
    title: 'Cinnamon Rolls', slug: 'cinnamon-rolls', noteKey: 'cinnamon-rolls', scans: ['CINNAMON ROLLS.png'],
  },
  'corn-bread-southern-style-with-buttermilk': {
    title: 'Corn Bread, Southern Style with Buttermilk (Revised 1995)', slug: 'corn-bread-southern-style-revised',
    noteKey: 'corn-bread-southern-style-with-buttermilk', scans: ['CORNBREAD REVISED 12.24.95.png'],
    yield: 'One 8 by 12 inch pan',
    patch: oneEgg,
  },
  'corn-bread-southern-style-with-buttermilk-variation': {
    title: 'Corn Bread, Southern Style with Buttermilk', slug: 'corn-bread-southern-style',
    noteKey: 'corn-bread-southern-style-with-butterk', scans: ['CORNBREAD SOUTHERN STYLE.png'],
    yield: 'One 9-inch square pan or 12 muffins',
    patch: oneEgg,
  },
  'dinner-rolls-alma-finken-carle': { title: 'Dinner Rolls', slug: 'dinner-rolls', noteKey: 'dinner-rolls', scans: ['DINNER ROLLS.png'] },
  'fluffy-buttermilk-biscuits': { scans: ['FLUFFY BUTERMILK BISCUITS.png'] },
  'stollen-alma-finken-carle-recipe': { title: 'Stöllen', slug: 'stollen', noteKey: 'stollen-alma-finken-carle', scans: ['STÖLLEN.png'] },
  'cocoanut-cake-deluxe-white-cake-with-cocoanut-icing': { title: 'Cocoanut Cake', slug: 'cocoanut-cake', noteKey: 'cocoanut-cake', scans: ['COCOANUT CAKE.png'] },
  'peanut-brittle-munching-microwave': { title: 'Peanut Brittle (Munching)', slug: 'peanut-brittle-munching', noteKey: 'peanut-brittle-munching', scans: ['PEANUT BRITTLE (MUNCHING).png'] },
  'gingerbread-men-cookies-old-fashioned-spicy': { title: 'Gingerbread Men Cookies', slug: 'gingerbread-men-cookies', noteKey: 'gingerbread-men-cookies', scans: ['GINGERBREAD MEN COOKIES.png'] },
  'liebkuchen-german-spiced-honey-cookies': { scans: ['LIEBKUCHEN.png'] },
  'pfeffernusse-pepper-nuts': { scans: ['PFEFFERNUSSE.png'] },
  'springerle-original-carle-recipe': { scans: ['SPRINGERLE NAGEL.png'], noteKey: 'springerle-original-carle-recipe' },
  'springerle-preferred-recipe': { scans: ['SPRINGERLE PG 1.png', 'SPRINGERLE PG 2.png'], noteKey: 'springerle-preferred' },
  'sugar-cookies-alice-carles': { scans: ['SUGAR COOKIES (ALICE CARLE).png'] },
  'sugar-cookies-preferred-recipe': {
    noteKey: 'sugar-cookies-preferred', scans: ['SUGAR COOKIES 50S.png', 'SUGAR COOKIES (PREFERED).png'],
    yield: 'About 2 1/2 dozen cookies',
  },
  'jumbo-shells-no-1-spinach-ricotta': { scans: ['JUMBO SHELLS NO. 1.png'] },
  'jumbo-shells-no-2-meat-filling': { scans: ['JUMBO SHELLS NO. 2.png'] },
  'chicken-casserole-vocla-poulet-denomandine': { title: 'Chicken Casserole', slug: 'chicken-casserole', noteKey: 'chicken-casserole', scans: ['CHICKEN CASSEROLE.png'] },
  'spaghetti-portofino-serves-one': { scans: ['SPAGHETTI PORTOTINO (SERVES ONE).png'], yield: 'Serves 1' },
  'spaghetti-portofino-serves-six': { scans: ['SPAGHETTI PORTOTINO (SERVES SIX).png'], yield: 'Serves 6' },
  'meringue-topping': { title: 'Meringue', slug: 'meringue', noteKey: 'meringue', scans: ['MERINGUE.png'] },
  'white-hush-puppies': { scans: ['HUSH PUPPIES.png'], noteKey: 'white-hush-puppies' },

  // Oil and margarine both became butter here, which left "melted butter, butter".
  'cornmeal-yeast-rolls': {
    patch: (r) => eachStep(r, (t) => t.replace('Combine milk, sugar, melted butter, butter and salt', 'Combine milk, sugar, all of the butter and salt')),
  },

  // Waffles were typed up with whites only. Traditional buttermilk waffles use
  // whole eggs, separated: yolks in the batter, whites beaten stiff and folded in.
  waffles: {
    yield: '12 four-inch waffles',
    patch(r) {
      const eggs = item(r, /large eggs/);
      if (eggs) { eggs.item = 'large eggs, separated'; eggs.why = 'Whole eggs, separated, in place of egg whites alone'; }
      eachStep(r, (t) => t
        .replace('Combine melted butter, buttermilk', 'Combine the egg yolks, melted butter, buttermilk')
        .replace('Fold in the eggs.', 'Beat the egg whites until stiff and fold them in.'));
    },
  },

  __pages: [
    { slug: 'memorandum', title: 'Memorandum from Wilfred Carle', scans: ['Memorandum.png'] },
  ],
};
