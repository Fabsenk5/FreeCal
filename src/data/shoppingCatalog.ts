/**
 * Static shopping catalog — Bring!-style suggestions, categories, unified
 * Lucide icons, pairings ("Das passt zu …") and supermarket aisle sorting.
 *
 * Conventions:
 * - `key` is stable and used as `catalog_key` in shopping_items/pantry_items.
 *   Never rename existing keys so stored history & pantry entries stay linked.
 *   Free-text items use `custom:<normalized-name>`.
 * - `pairing` holds catalog keys that go well with this article.
 * - `icon` maps to a verified Lucide icon in `categoryIcons.ts`.
 */

export type ShoppingListTemplate = 'lebensmittel' | 'haushalt' | 'einrichtung' | 'custom';

export type ShoppingCategoryId =
    | 'obst-gemuese'
    | 'brot-gebaeck'
    | 'milch-kaese'
    | 'fleisch-fisch'
    | 'getreide'
    | 'vorrat-konserven'
    | 'tiefkuehl'
    | 'snacks-suesses'
    | 'getraenke'
    | 'haushalt'
    | 'pflege'
    | 'einrichtung'
    | 'sonstiges';

export type ShoppingIconName =
    | 'Apple'
    | 'Banana'
    | 'Cherry'
    | 'Citrus'
    | 'Grape'
    | 'Carrot'
    | 'LeafyGreen'
    | 'Salad'
    | 'Bean'
    | 'Sprout'
    | 'Vegan'
    | 'Flame'
    | 'Flower2'
    | 'Croissant'
    | 'Sandwich'
    | 'Cake'
    | 'CakeSlice'
    | 'Cupcake'
    | 'Donut'
    | 'Cookie'
    | 'Milk'
    | 'MilkOff'
    | 'Egg'
    | 'Cheese'
    | 'Beef'
    | 'Ham'
    | 'Bacon'
    | 'Drumstick'
    | 'Fish'
    | 'Shrimp'
    | 'Hamburger'
    | 'Wheat'
    | 'CookingPot'
    | 'Soup'
    | 'Can'
    | 'Pizza'
    | 'Snowflake'
    | 'IceCreamCone'
    | 'IceCreamBowl'
    | 'Candy'
    | 'Lollipop'
    | 'Popcorn'
    | 'Nut'
    | 'Coffee'
    | 'CupSoda'
    | 'CanSoda'
    | 'GlassWater'
    | 'Beer'
    | 'Wine'
    | 'BottleWine'
    | 'Martini'
    | 'Toilet'
    | 'Scroll'
    | 'Trash2'
    | 'WashingMachine'
    | 'BroomSparkles'
    | 'MopSparkles'
    | 'BrushCleaning'
    | 'SprayCan'
    | 'Battery'
    | 'Lightbulb'
    | 'Cat'
    | 'Dog'
    | 'SoapDispenserDroplet'
    | 'Toothbrush'
    | 'PerfumeBottle'
    | 'Bandage'
    | 'Pill'
    | 'PillBottle'
    | 'ShowerHead'
    | 'Sun'
    | 'HeartPulse'
    | 'Sofa'
    | 'Armchair'
    | 'BedDouble'
    | 'TowelRack'
    | 'Blinds'
    | 'Frame'
    | 'Lamp'
    | 'MirrorRound'
    | 'PlantPot'
    | 'Boxes'
    | 'Shirt'
    | 'Wrench'
    | 'Hammer'
    | 'Screw'
    | 'Plug'
    | 'Gift'
    | 'Mail'
    | 'Pencil'
    | 'ShoppingBag'
    | 'Bath'
    | 'PaperBag'
    | 'Scissors'
    | 'Leaf'
    | 'Package'
    | 'Sparkles'
    | 'Droplets';

export interface ShoppingCategory {
    id: ShoppingCategoryId;
    label: string;
}

/** Natural German supermarket aisle order. */
export const SHOPPING_CATEGORIES: ShoppingCategory[] = [
    { id: 'obst-gemuese', label: 'Obst & Gemüse' },
    { id: 'brot-gebaeck', label: 'Brot & Gebäck' },
    { id: 'milch-kaese', label: 'Milch, Eier & Käse' },
    { id: 'fleisch-fisch', label: 'Fleisch, Fisch & Veggie' },
    { id: 'getreide', label: 'Nudeln, Reis & Backen' },
    { id: 'vorrat-konserven', label: 'Vorrat, Soßen & Gewürze' },
    { id: 'tiefkuehl', label: 'Tiefkühl' },
    { id: 'snacks-suesses', label: 'Snacks & Süßwaren' },
    { id: 'getraenke', label: 'Getränke' },
    { id: 'haushalt', label: 'Haushalt & Küche' },
    { id: 'pflege', label: 'Drogerie & Pflege' },
    { id: 'einrichtung', label: 'Wohnen & Einrichtung' },
    { id: 'sonstiges', label: 'Sonstiges' },
];

const categoryById = new Map(SHOPPING_CATEGORIES.map(c => [c.id, c]));

const TEMPLATE_CATEGORY_ORDER: Record<ShoppingListTemplate, ShoppingCategoryId[]> = {
    lebensmittel: SHOPPING_CATEGORIES.map(c => c.id),
    haushalt: [
        'haushalt',
        'pflege',
        'einrichtung',
        'getraenke',
        'vorrat-konserven',
        'getreide',
        'snacks-suesses',
        'obst-gemuese',
        'brot-gebaeck',
        'milch-kaese',
        'fleisch-fisch',
        'tiefkuehl',
        'sonstiges',
    ],
    einrichtung: [
        'einrichtung',
        'haushalt',
        'pflege',
        'sonstiges',
        'obst-gemuese',
        'brot-gebaeck',
        'milch-kaese',
        'fleisch-fisch',
        'getreide',
        'vorrat-konserven',
        'tiefkuehl',
        'snacks-suesses',
        'getraenke',
    ],
    custom: SHOPPING_CATEGORIES.map(c => c.id),
};

export function getOrderedCategories(template?: ShoppingListTemplate): ShoppingCategory[] {
    const order = TEMPLATE_CATEGORY_ORDER[template ?? 'lebensmittel'] ?? TEMPLATE_CATEGORY_ORDER.lebensmittel;
    return order
        .map(id => categoryById.get(id))
        .filter((cat): cat is ShoppingCategory => !!cat);
}

export function categoryLabel(id: string): string {
    return categoryById.get(id as ShoppingCategoryId)?.label ?? 'Sonstiges';
}

export interface CatalogItem {
    key: string;
    name: string;
    category: ShoppingCategoryId;
    /** Explicit unified Lucide icon name for this article. */
    icon: ShoppingIconName;
    /** Alternative spellings / plurals matched by the search. */
    synonyms?: string[];
    /** Keys of articles that go well with this one ("Das passt zu …"). */
    pairing?: string[];
    /** Unit suggestions offered in the detail chips. */
    units?: string[];
}

const STK = ['Stk', 'Pack', 'Bund'];
const G = ['g', 'kg', 'Stk'];
const ML = ['ml', 'L', 'Stk'];

function item(
    key: string,
    name: string,
    category: ShoppingCategoryId,
    icon: ShoppingIconName,
    extra?: Partial<Pick<CatalogItem, 'synonyms' | 'pairing' | 'units'>>,
): CatalogItem {
    return { key, name, category, icon, ...extra };
}

export const SHOPPING_CATALOG: CatalogItem[] = [
    // ---- Obst & Gemüse ----
    item('aepfel', 'Äpfel', 'obst-gemuese', 'Apple', { synonyms: ['apfel', 'äpfel'], units: ['kg', 'Stk'] }),
    item('bananen', 'Bananen', 'obst-gemuese', 'Banana', { synonyms: ['banane'], units: ['Stk', 'kg'] }),
    item('birnen', 'Birnen', 'obst-gemuese', 'Apple', { synonyms: ['birne'], units: STK }),
    item('erdbeeren', 'Erdbeeren', 'obst-gemuese', 'Cherry', { synonyms: ['erdbeere'], units: ['g', 'Schale'] }),
    item('heidelbeeren', 'Heidelbeeren', 'obst-gemuese', 'Cherry', { synonyms: ['blaubeeren', 'heidelbeere', 'beeren'], units: ['g', 'Schale'] }),
    item('himbeeren', 'Himbeeren', 'obst-gemuese', 'Cherry', { synonyms: ['himbeere', 'beeren'], units: ['g', 'Schale'] }),
    item('kirschen', 'Kirschen', 'obst-gemuese', 'Cherry', { synonyms: ['kirsche'], units: ['g', 'kg'] }),
    item('trauben', 'Trauben', 'obst-gemuese', 'Grape', { synonyms: ['weintrauben'], units: ['kg', 'g'] }),
    item('orangen', 'Orangen', 'obst-gemuese', 'Citrus', { synonyms: ['orange', 'apfelsinen'], units: ['kg', 'Stk', 'Netz'] }),
    item('mandarinen', 'Mandarinen', 'obst-gemuese', 'Citrus', { synonyms: ['clementinen', 'mandarine'], units: ['kg', 'Netz', 'Stk'] }),
    item('zitronen', 'Zitronen', 'obst-gemuese', 'Citrus', { synonyms: ['zitrone', 'limetten', 'limette'], units: STK }),
    item('melone', 'Melone', 'obst-gemuese', 'Citrus', { synonyms: ['wassermelone', 'honigmelone'], units: STK }),
    item('ananas', 'Ananas', 'obst-gemuese', 'Citrus', { units: STK }),
    item('mango', 'Mango', 'obst-gemuese', 'Citrus', { units: STK }),
    item('kiwi', 'Kiwi', 'obst-gemuese', 'Citrus', { synonyms: ['kiwis'], units: STK }),
    item('pfirsiche', 'Pfirsiche', 'obst-gemuese', 'Apple', { synonyms: ['pfirsich', 'nektarinen'], units: STK }),
    item('pflaumen', 'Pflaumen', 'obst-gemuese', 'Grape', { synonyms: ['zwetschgen', 'pflaume'], units: ['g', 'kg'] }),
    item('avocado', 'Avocado', 'obst-gemuese', 'Sprout', { synonyms: ['avocados'], pairing: ['brot', 'zitronen', 'tomaten'], units: STK }),
    item('tomaten', 'Tomaten', 'obst-gemuese', 'Cherry', { synonyms: ['tomate', 'cherrytomaten', 'cocktailtomaten'], pairing: ['mozzarella', 'zwiebeln', 'kraeuter'], units: ['kg', 'Stk', 'Pack'] }),
    item('gurken', 'Gurken', 'obst-gemuese', 'LeafyGreen', { synonyms: ['gurke', 'salatgurke', 'minigurke'], units: STK }),
    item('karotten', 'Karotten', 'obst-gemuese', 'Carrot', { synonyms: ['möhren', 'mohren', 'karotte', 'wurzel'], units: ['kg', 'Bund'] }),
    item('suesskartoffeln', 'Süßkartoffeln', 'obst-gemuese', 'Carrot', { synonyms: ['süßkartoffel', 'sweet potato'], units: ['kg', 'Stk'] }),
    item('kartoffeln', 'Kartoffeln', 'obst-gemuese', 'Bean', { synonyms: ['kartoffel', 'erdäpfel'], pairing: ['zwiebeln', 'knoblauch', 'butter'], units: ['kg', 'Netz'] }),
    item('zwiebeln', 'Zwiebeln', 'obst-gemuese', 'Sprout', { synonyms: ['zwiebel', 'rote zwiebeln', 'schalotten'], pairing: ['kartoffeln', 'hackfleisch', 'knoblauch'], units: ['kg', 'Stk', 'Netz'] }),
    item('fruehlingszwiebeln', 'Frühlingszwiebeln', 'obst-gemuese', 'LeafyGreen', { synonyms: ['lauchzwiebeln', 'schalotte'], units: ['Bund', 'Stk'] }),
    item('knoblauch', 'Knoblauch', 'obst-gemuese', 'Sprout', { synonyms: ['knoblauchzehe'], pairing: ['spaghetti', 'tomatensauce', 'olivenoel'], units: STK }),
    item('ingwer', 'Ingwer', 'obst-gemuese', 'Flame', { synonyms: ['ginger'], pairing: ['zitronen', 'tee', 'knoblauch'], units: ['Stk', 'g'] }),
    item('chili', 'Chili', 'obst-gemuese', 'Flame', { synonyms: ['peperoni', 'chilischote'], units: STK }),
    item('paprika', 'Paprika', 'obst-gemuese', 'Salad', { synonyms: ['paprikaschote', 'spitzpaprika'], units: ['Stk', 'Pack'] }),
    item('zucchini', 'Zucchini', 'obst-gemuese', 'LeafyGreen', { synonyms: ['zucchinis'], units: STK }),
    item('aubergine', 'Aubergine', 'obst-gemuese', 'LeafyGreen', { synonyms: ['auberginen', 'melanzani'], units: STK }),
    item('brokkoli', 'Brokkoli', 'obst-gemuese', 'LeafyGreen', { synonyms: ['broccoli'], units: STK }),
    item('blumenkohl', 'Blumenkohl', 'obst-gemuese', 'LeafyGreen', { synonyms: ['karfiol'], units: STK }),
    item('kohlrabi', 'Kohlrabi', 'obst-gemuese', 'Sprout', { units: STK }),
    item('radieschen', 'Radieschen', 'obst-gemuese', 'Cherry', { units: ['Bund'] }),
    item('spargel', 'Spargel', 'obst-gemuese', 'Sprout', { synonyms: ['grüner spargel', 'weißer spargel'], pairing: ['kartoffeln', 'butter'], units: ['Bund', 'g'] }),
    item('mais', 'Mais', 'obst-gemuese', 'Wheat', { synonyms: ['maiskolben', 'zuckermais'], units: ['Stk', 'Pack'] }),
    item('spinat', 'Spinat', 'obst-gemuese', 'LeafyGreen', { synonyms: ['blattspinat', 'babyspinat'], units: G }),
    item('salat', 'Salat', 'obst-gemuese', 'Salad', { synonyms: ['kopfsalat', 'eisbergsalat', 'rucola', 'feldsalat', 'romana'], pairing: ['tomaten', 'gurken', 'olivenoel', 'essig', 'salatkerne'], units: ['Stk', 'Pack'] }),
    item('kohl', 'Kohl', 'obst-gemuese', 'LeafyGreen', { synonyms: ['weißkohl', 'rotkohl', 'wirsing', 'spitzkohl', 'chinakohl', 'grünkohl', 'rosenkohl'], units: ['Stk', 'g'] }),
    item('rote-bete', 'Rote Bete', 'obst-gemuese', 'Carrot', { synonyms: ['rote beete', 'rande'], units: ['Pack', 'g'] }),
    item('kraeuter', 'Kräuter', 'obst-gemuese', 'Sprout', { synonyms: ['basilikum', 'petersilie', 'schnittlauch', 'koriander', 'dill', 'minze'], units: ['Bund', 'Topf'] }),
    item('pilze', 'Pilze', 'obst-gemuese', 'Sprout', { synonyms: ['champignons', 'champignon', 'pfifferlinge'], pairing: ['sahne', 'spaghetti', 'zwiebeln'], units: G }),
    item('kuerbis', 'Kürbis', 'obst-gemuese', 'Carrot', { synonyms: ['kürbis', 'hokkaido', 'butternut'], units: STK }),
    item('lauch', 'Lauch', 'obst-gemuese', 'LeafyGreen', { synonyms: ['porree'], units: ['Stk', 'Bund'] }),
    item('sellerie', 'Sellerie', 'obst-gemuese', 'Sprout', { synonyms: ['staudensellerie', 'knollensellerie'], units: STK }),

    // ---- Brot & Gebäck ----
    item('brot', 'Brot', 'brot-gebaeck', 'Sandwich', { synonyms: ['vollkornbrot', 'mischbrot', 'bauernbrot', 'sauerteig'], pairing: ['butter', 'kaese', 'brotaufstrich-konfituere'], units: ['Stk', 'Laib'] }),
    item('toast', 'Toastbrot', 'brot-gebaeck', 'Sandwich', { synonyms: ['toast', 'sandwichtoast', 'vollkorntoast'], pairing: ['butter', 'kaese', 'wurst'], units: ['Pack'] }),
    item('baguette', 'Baguette', 'brot-gebaeck', 'Sandwich', { synonyms: ['ciabatta', 'fladenbrot'], pairing: ['kraeuterbutter', 'kaese'], units: STK }),
    item('broetchen', 'Brötchen', 'brot-gebaeck', 'Croissant', { synonyms: ['brötchen', 'semmeln', 'schrippen', 'weggli'], pairing: ['butter', 'brotaufstrich-konfituere', 'kaese'], units: STK }),
    item('brezel', 'Brezeln', 'brot-gebaeck', 'Croissant', { synonyms: ['brezel', 'laugengebäck', 'laugenstange'], units: STK }),
    item('croissant', 'Croissants', 'brot-gebaeck', 'Croissant', { synonyms: ['croissant', 'gipfeli'], pairing: ['butter', 'brotaufstrich-konfituere'], units: STK }),
    item('wraps', 'Wraps', 'brot-gebaeck', 'Sandwich', { synonyms: ['tortilla wraps', 'fladen', 'dürüm'], pairing: ['frischkaese', 'salat', 'haehnchen'], units: ['Pack'] }),
    item('burgerbroetchen', 'Burgerbrötchen', 'brot-gebaeck', 'Hamburger', { synonyms: ['buns', 'burger buns', 'hotdogbrötchen'], pairing: ['hackfleisch', 'cheddar', 'salat'], units: ['Pack'] }),
    item('knaeckebrot', 'Knäckebrot', 'brot-gebaeck', 'Sandwich', { synonyms: ['knäcke', 'zwieback'], pairing: ['frischkaese'], units: ['Pack'] }),
    item('pizzateig', 'Pizzateig', 'brot-gebaeck', 'Pizza', { synonyms: ['flammkuchenteig'], pairing: ['tomatensauce', 'mozzarella', 'reibekaese'], units: ['Rolle', 'Pack'] }),
    item('blaetterteig', 'Blätterteig', 'brot-gebaeck', 'Croissant', { synonyms: ['blätterteig'], units: ['Rolle', 'Pack'] }),
    item('kuchen', 'Kuchen', 'brot-gebaeck', 'CakeSlice', { synonyms: ['torte', 'gebäck'], units: ['Stk', 'Pack'] }),
    item('muffins', 'Muffins', 'brot-gebaeck', 'Cupcake', { synonyms: ['muffin', 'cupcake'], units: ['Pack', 'Stk'] }),
    item('donuts', 'Donuts', 'brot-gebaeck', 'Donut', { synonyms: ['donut', 'berliner', 'krapfen'], units: ['Stk', 'Pack'] }),

    // ---- Milch, Eier & Käse ----
    item('milch', 'Milch', 'milch-kaese', 'Milk', { synonyms: ['vollmilch', 'h-milch', 'fettarme milch'], pairing: ['muesli', 'kaffee', 'haferflocken'], units: ML }),
    item('milchersatz', 'Hafermilch', 'milch-kaese', 'MilkOff', { synonyms: ['haferdrink', 'mandelmilch', 'sojamilch', 'pflanzenmilch'], pairing: ['kaffee', 'muesli'], units: ML }),
    item('butter', 'Butter', 'milch-kaese', 'Milk', { synonyms: ['margarine', 'süßrahmbutter'], pairing: ['brot', 'broetchen'], units: ['Stk', 'g'] }),
    item('kraeuterbutter', 'Kräuterbutter', 'milch-kaese', 'Milk', { synonyms: ['kräuterbutter', 'knoblauchbutter'], pairing: ['baguette', 'kartoffeln'], units: ['Stk', 'Pack'] }),
    item('eier', 'Eier', 'milch-kaese', 'Egg', { synonyms: ['ei', 'freilandeier', 'bioeier'], pairing: ['mehl', 'milch', 'speck'], units: ['Stk', 'Pack'] }),
    item('joghurt', 'Joghurt', 'milch-kaese', 'Milk', { synonyms: ['jogurt', 'naturjoghurt', 'griechischer joghurt'], pairing: ['muesli', 'heidelbeeren', 'honig'], units: ['Stk', 'g'] }),
    item('quark', 'Quark', 'milch-kaese', 'Milk', { synonyms: ['topfen', 'skyr', 'magerquark'], pairing: ['kartoffeln', 'kraeuter', 'erdbeeren'], units: ['g', 'Stk'] }),
    item('sahne', 'Sahne', 'milch-kaese', 'Milk', { synonyms: ['schlagobers', 'schlagsahne', 'rahm', 'kochsahne'], pairing: ['pilze', 'spaghetti'], units: ML }),
    item('creme-fraiche', 'Crème fraîche', 'milch-kaese', 'Milk', { synonyms: ['creme fraiche', 'schmand'], units: ['Becher', 'g'] }),
    item('saure-sahne', 'Saure Sahne', 'milch-kaese', 'Milk', { synonyms: ['sauerrahm'], units: ['Becher', 'g'] }),
    item('mascarpone', 'Mascarpone', 'milch-kaese', 'Milk', { units: ['Becher', 'g'] }),
    item('huettenkaese', 'Hüttenkäse', 'milch-kaese', 'Cheese', { synonyms: ['körniger frischkäse', 'hüttenkäse'], units: ['Becher', 'g'] }),
    item('frischkaese', 'Frischkäse', 'milch-kaese', 'Cheese', { synonyms: ['philadelphia', 'streichkäse'], pairing: ['brot', 'wraps'], units: ['g', 'Pack'] }),
    item('kaese', 'Käse', 'milch-kaese', 'Cheese', { synonyms: ['gouda', 'emmentaler', 'scheibenkäse', 'bergkäse'], pairing: ['brot', 'wein'], units: ['g', 'Pack', 'Stk'] }),
    item('cheddar', 'Cheddar', 'milch-kaese', 'Cheese', { pairing: ['burgerbroetchen', 'hackfleisch'], units: ['g', 'Pack'] }),
    item('camembert', 'Camembert', 'milch-kaese', 'Cheese', { synonyms: ['brie', 'weichkäse'], pairing: ['baguette', 'trauben'], units: STK }),
    item('feta', 'Feta', 'milch-kaese', 'Cheese', { synonyms: ['schafskäse', 'hirtenkäse'], pairing: ['tomaten', 'gurken', 'olivenoel'], units: ['Pack', 'g'] }),
    item('mozzarella', 'Mozzarella', 'milch-kaese', 'Cheese', { synonyms: ['burrata', 'büffelmozzarella'], pairing: ['tomaten', 'pizza', 'kraeuter'], units: ['Pack', 'Stk'] }),
    item('parmesan', 'Parmesan', 'milch-kaese', 'Cheese', { synonyms: ['grana padano', 'pecorino'], pairing: ['spaghetti', 'tomatensauce', 'pesto'], units: G }),
    item('reibekaese', 'Reibkäse', 'milch-kaese', 'Cheese', { synonyms: ['reibekäse', 'geriebener käse', 'streukäse'], pairing: ['spaghetti', 'pizza'], units: G }),
    item('grillkaese', 'Grillkäse / Halloumi', 'milch-kaese', 'Cheese', { synonyms: ['halloumi', 'grillkäse', 'ziegenkäse', 'ricotta'], units: ['Pack', 'g'] }),
    item('pudding', 'Pudding', 'milch-kaese', 'IceCreamBowl', { synonyms: ['milchreis', 'mousse', 'joghurt drink'], units: ['Pack', 'Becher'] }),

    // ---- Fleisch, Fisch & Veggie ----
    item('haehnchen', 'Hähnchen', 'fleisch-fisch', 'Drumstick', { synonyms: ['huhn', 'hähnchenbrust', 'poulet', 'chicken'], pairing: ['reis', 'gewuerze-curry', 'brokkoli'], units: G }),
    item('pute', 'Pute', 'fleisch-fisch', 'Drumstick', { synonyms: ['putenbrust', 'putenfilet'], units: G }),
    item('hackfleisch', 'Hackfleisch', 'fleisch-fisch', 'Beef', { synonyms: ['gehacktes', 'faschiertes', 'rinderhack'], pairing: ['spaghetti', 'tomatensauce', 'zwiebeln'], units: G }),
    item('rindfleisch', 'Rindfleisch', 'fleisch-fisch', 'Beef', { synonyms: ['steak', 'rinderfilet', 'gulasch'], units: G }),
    item('schweinefleisch', 'Schweinefleisch', 'fleisch-fisch', 'Beef', { synonyms: ['schnitzel', 'schwein', 'filet'], units: G }),
    item('wurst', 'Wurst', 'fleisch-fisch', 'Ham', { synonyms: ['aufschnitt', 'salami', 'schinken', 'lyoner'], pairing: ['brot', 'broetchen'], units: ['Pack', 'g'] }),
    item('bratwurst', 'Bratwurst', 'fleisch-fisch', 'Ham', { synonyms: ['würstchen', 'wiener', 'grillwurst'], pairing: ['senf', 'broetchen'], units: ['Pack', 'Stk'] }),
    item('speck', 'Speck', 'fleisch-fisch', 'Bacon', { synonyms: ['bacon', 'schinkenwürfel'], pairing: ['eier', 'spaghetti'], units: ['Pack', 'g'] }),
    item('lachs', 'Lachs', 'fleisch-fisch', 'Fish', { synonyms: ['räucherlachs', 'lachsfilet'], pairing: ['reis', 'spinat', 'zitronen'], units: ['g', 'Pack'] }),
    item('fischfilet', 'Fischfilet', 'fleisch-fisch', 'Fish', { synonyms: ['fisch', 'kabeljau', 'seelachs', 'forelle'], pairing: ['kartoffeln', 'zitronen'], units: G }),
    item('thunfisch', 'Thunfisch', 'fleisch-fisch', 'Fish', { synonyms: ['tuna', 'thon'], pairing: ['nudeln', 'salat', 'zwiebeln'], units: ['Dose', 'g'] }),
    item('garnelen', 'Garnelen', 'fleisch-fisch', 'Shrimp', { synonyms: ['shrimps', 'crevetten', 'scampi'], pairing: ['spaghetti', 'knoblauch', 'olivenoel'], units: G }),
    item('tofu', 'Tofu', 'fleisch-fisch', 'Vegan', { synonyms: ['räuchertofu', 'naturtofu'], pairing: ['sojasauce', 'reis', 'brokkoli'], units: ['Pack', 'g'] }),
    item('hummus', 'Hummus', 'fleisch-fisch', 'Vegan', { synonyms: ['humus'], pairing: ['karotten', 'wraps', 'brot'], units: ['Becher', 'g'] }),
    item('falafel', 'Falafel', 'fleisch-fisch', 'Vegan', { pairing: ['hummus', 'wraps', 'salat'], units: ['Pack'] }),
    item('veggie-burger', 'Veggie-Burger', 'fleisch-fisch', 'Hamburger', { synonyms: ['veggie patty', 'vegetarisch', 'vegane würstchen'], pairing: ['burgerbroetchen', 'salat'], units: ['Pack'] }),

    // ---- Nudeln, Reis & Backen ----
    item('nudeln', 'Nudeln', 'getreide', 'Wheat', { synonyms: ['pasta', 'penne', 'fusilli', 'farfalle', 'rigatoni'], pairing: ['tomatensauce', 'pesto', 'parmesan'], units: ['g', 'Pack'] }),
    item('spaghetti', 'Spaghetti', 'getreide', 'Wheat', { synonyms: ['pasta', 'linguine'], pairing: ['tomatensauce', 'parmesan', 'reibekaese', 'hackfleisch'], units: ['g', 'Pack'] }),
    item('gnocchi', 'Gnocchi', 'getreide', 'Wheat', { pairing: ['pesto', 'tomatensauce', 'parmesan'], units: ['Pack', 'g'] }),
    item('reis', 'Reis', 'getreide', 'Wheat', { synonyms: ['basmatireis', 'jasminreis', 'risottoreis'], pairing: ['haehnchen', 'lachs', 'gewuerze-curry'], units: ['g', 'kg'] }),
    item('couscous', 'Couscous', 'getreide', 'Wheat', { synonyms: ['bulgur'], pairing: ['feta', 'tomaten', 'gurken'], units: ['g', 'Pack'] }),
    item('quinoa', 'Quinoa', 'getreide', 'Wheat', { units: ['g', 'Pack'] }),
    item('linsen', 'Linsen', 'getreide', 'Bean', { synonyms: ['rote linsen', 'berg linsen'], units: ['g', 'Pack'] }),
    item('muesli', 'Müsli', 'getreide', 'Wheat', { synonyms: ['müsli', 'cornflakes', 'granola', 'cerealien'], pairing: ['milch', 'joghurt', 'heidelbeeren'], units: ['g', 'Pack'] }),
    item('haferflocken', 'Haferflocken', 'getreide', 'Wheat', { synonyms: ['oats', 'porridge'], pairing: ['milch', 'bananen', 'honig'], units: ['g', 'Pack'] }),
    item('mehl', 'Mehl', 'getreide', 'Wheat', { synonyms: ['weizenmehl', 'dinkelmehl'], pairing: ['eier', 'milch', 'hefe', 'backpulver'], units: ['kg', 'g'] }),
    item('zucker', 'Zucker', 'getreide', 'Sparkles', { synonyms: ['puderzucker', 'rohrzucker', 'brauner zucker'], units: ['kg', 'g'] }),
    item('vanillezucker', 'Vanillezucker', 'getreide', 'Sparkles', { synonyms: ['vanille'], pairing: ['mehl', 'backpulver'], units: ['Pack'] }),
    item('hefe', 'Hefe', 'getreide', 'Package', { synonyms: ['trockenhefe', 'frische hefe'], pairing: ['mehl'], units: ['Stk', 'Pack'] }),
    item('backpulver', 'Backpulver', 'getreide', 'Package', { synonyms: ['natron'], pairing: ['mehl'], units: ['Pack'] }),
    item('paniermehl', 'Paniermehl', 'getreide', 'Wheat', { synonyms: ['semmelbrösel'], units: ['Pack', 'g'] }),
    item('backkakao', 'Backkakao', 'getreide', 'Sparkles', { synonyms: ['kakaopulver backen', 'schokodrops', 'kuvertüre', 'backschokolade'], pairing: ['mehl', 'zucker', 'butter'], units: ['Pack', 'g'] }),
    item('speisestaerke', 'Speisestärke', 'getreide', 'Wheat', { synonyms: ['mondamin', 'stärke', 'gelatine', 'agar-agar'], units: ['Pack', 'g'] }),

    // ---- Vorrat, Soßen & Gewürze ----
    item('tomatensauce', 'Tomatensauce', 'vorrat-konserven', 'CookingPot', { synonyms: ['passata', 'tomatensosse', 'pizzatomaten'], pairing: ['spaghetti', 'parmesan', 'hackfleisch'], units: ['Glas', 'Dose'] }),
    item('dosentomaten', 'Dosentomaten', 'vorrat-konserven', 'Can', { synonyms: ['gehackte tomaten', 'tomaten dose'], pairing: ['spaghetti', 'knoblauch', 'zwiebeln'], units: ['Dose'] }),
    item('pesto', 'Pesto', 'vorrat-konserven', 'CookingPot', { synonyms: ['pesto verde', 'pesto rosso'], pairing: ['nudeln', 'gnocchi', 'parmesan'], units: ['Glas'] }),
    item('kokosmilch', 'Kokosmilch', 'vorrat-konserven', 'Can', { pairing: ['reis', 'gewuerze-curry', 'haehnchen'], units: ['Dose', 'ml'] }),
    item('kichererbsen', 'Kichererbsen', 'vorrat-konserven', 'Can', { synonyms: ['kichererbsen dose'], pairing: ['knoblauch', 'zitronen', 'olivenoel'], units: ['Dose', 'g'] }),
    item('kidneybohnen', 'Kidneybohnen', 'vorrat-konserven', 'Can', { synonyms: ['bohnen dose', 'weiße bohnen'], units: ['Dose'] }),
    item('mais-dose', 'Mais (Dose)', 'vorrat-konserven', 'Can', { synonyms: ['dosenmais', 'mais dose'], pairing: ['salat', 'wraps'], units: ['Dose'] }),
    item('gemuesebruehe', 'Gemüsebrühe', 'vorrat-konserven', 'Soup', { synonyms: ['brühe', 'bouillon', 'hühnerbrühe'], units: ['Glas', 'Pack'] }),
    item('olivenoel', 'Olivenöl', 'vorrat-konserven', 'Droplets', { synonyms: ['olivenöl', 'öl', 'oel', 'sonnenblumenöl', 'rapsöl'], pairing: ['spaghetti', 'salat', 'essig'], units: ML }),
    item('essig', 'Essig', 'vorrat-konserven', 'Droplets', { synonyms: ['balsamico', 'apfelessig'], pairing: ['olivenoel', 'salat'], units: ML }),
    item('sojasauce', 'Sojasauce', 'vorrat-konserven', 'Droplets', { synonyms: ['sojasoße', 'teriyaki'], pairing: ['tofu', 'reis'], units: ML }),
    item('ketchup', 'Ketchup', 'vorrat-konserven', 'CookingPot', { pairing: ['tk-pommes', 'bratwurst'], units: ['Flasche'] }),
    item('mayonnaise', 'Mayonnaise', 'vorrat-konserven', 'CookingPot', { synonyms: ['mayo', 'remoulade'], pairing: ['tk-pommes'], units: ['Glas', 'Tube'] }),
    item('senf', 'Senf', 'vorrat-konserven', 'CookingPot', { pairing: ['bratwurst', 'wurst'], units: ['Glas', 'Tube'] }),
    item('brotaufstrich-konfituere', 'Konfitüre', 'vorrat-konserven', 'CookingPot', { synonyms: ['konfitüre', 'marmelade', 'aufstrich'], pairing: ['brot', 'broetchen', 'croissant'], units: ['Glas'] }),
    item('honig', 'Honig', 'vorrat-konserven', 'Droplets', { pairing: ['brot', 'tee', 'joghurt'], units: ['Glas'] }),
    item('nuss-nougat-creme', 'Nutella / Schokocreme', 'vorrat-konserven', 'CookingPot', { synonyms: ['nutella', 'schokocreme', 'nuss-nougat'], pairing: ['brot', 'toast', 'croissant'], units: ['Glas'] }),
    item('erdnussbutter', 'Erdnussbutter', 'vorrat-konserven', 'Nut', { synonyms: ['erdnussmus', 'mandelmus'], pairing: ['bananen', 'haferflocken'], units: ['Glas'] }),
    item('gewuerze-salz', 'Salz', 'vorrat-konserven', 'Sparkles', { synonyms: ['meersalz', 'jodsalz'], units: ['Pack'] }),
    item('gewuerze-pfeffer', 'Pfeffer', 'vorrat-konserven', 'Flame', { units: ['Pack', 'Mühle'] }),
    item('gewuerze-curry', 'Curry', 'vorrat-konserven', 'Flame', { pairing: ['reis', 'haehnchen', 'kokosmilch'], units: ['Pack', 'Glas'] }),
    item('gewuerze-paprika', 'Paprikapulver', 'vorrat-konserven', 'Flame', { synonyms: ['paprika edelsüß', 'rosenscharf'], units: ['Glas', 'Pack'] }),
    item('gewuerze-oregano', 'Oregano', 'vorrat-konserven', 'Sprout', { synonyms: ['italienische kräuter', 'thymian', 'rosmarin'], pairing: ['tomatensauce', 'pizza'], units: ['Glas', 'Pack'] }),
    item('gewuerze-zimt', 'Zimt', 'vorrat-konserven', 'Sparkles', { pairing: ['haferflocken', 'aepfel'], units: ['Glas', 'Pack'] }),
    item('salatkerne', 'Salatkerne', 'vorrat-konserven', 'Nut', { synonyms: ['kerne', 'kernemix', 'salatkerne mix', 'sonnenblumenkerne', 'kürbiskerne', 'pinienkerne', 'salat-topping', 'salattopping'], pairing: ['salat', 'olivenoel', 'essig', 'tomaten'], units: ['Pack', 'g'] }),
    item('samen-saaten', 'Samen & Saaten', 'vorrat-konserven', 'Sprout', { synonyms: ['chiasamen', 'chia', 'leinsamen', 'sesam', 'hanfsamen', 'flohsamenschalen', 'saaten', 'körner'], pairing: ['joghurt', 'haferflocken', 'salat'], units: ['Pack', 'g'] }),
    item('croutons', 'Croutons', 'vorrat-konserven', 'Cookie', { synonyms: ['röstzwiebeln', 'salatcroutons'], pairing: ['salat', 'salatkerne'], units: ['Pack', 'g'] }),
    item('salatdressing', 'Salatdressing', 'vorrat-konserven', 'Droplets', { synonyms: ['dressing', 'vinaigrette', 'balsamicocreme', 'crema di balsamico'], pairing: ['salat', 'salatkerne', 'tomaten'], units: ['Flasche'] }),
    item('tomatenmark', 'Tomatenmark', 'vorrat-konserven', 'CookingPot', { synonyms: ['tomatenpüree'], pairing: ['zwiebeln', 'knoblauch', 'hackfleisch'], units: ['Tube', 'Dose'] }),
    item('oliven', 'Oliven', 'vorrat-konserven', 'Cherry', { synonyms: ['kapern', 'peperoni glas', 'getrocknete tomaten', 'antipasti'], units: ['Glas', 'Pack'] }),
    item('gewuerzgurken', 'Gewürzgurken', 'vorrat-konserven', 'LeafyGreen', { synonyms: ['essiggurken', 'cornichons', 'silberzwiebeln', 'eingelegte gurken'], units: ['Glas'] }),

    // ---- Tiefkühl ----
    item('pizza', 'TK-Pizza', 'tiefkuehl', 'Pizza', { synonyms: ['pizza', 'tiefkühlpizza', 'flammkuchen'], pairing: ['reibekaese', 'salat'], units: STK }),
    item('tk-pommes', 'Pommes (TK)', 'tiefkuehl', 'Snowflake', { synonyms: ['pommes', 'fritten', 'kroketten'], pairing: ['ketchup', 'mayonnaise'], units: ['Pack'] }),
    item('tk-gemuese', 'TK-Gemüse', 'tiefkuehl', 'Snowflake', { synonyms: ['tiefkühlgemüse', 'erbsen', 'gemüsemix'], units: ['Pack'] }),
    item('tk-spinat', 'TK-Spinat', 'tiefkuehl', 'LeafyGreen', { synonyms: ['rahmspinat', 'blattspinat tk'], units: ['Pack'] }),
    item('tk-beeren', 'TK-Beeren', 'tiefkuehl', 'Cherry', { synonyms: ['tiefkühlbeeren', 'beerenmix'], pairing: ['joghurt', 'haferflocken'], units: ['Pack'] }),
    item('tk-kraeuter', 'TK-Kräuter', 'tiefkuehl', 'Sprout', { synonyms: ['tiefkühlkräuter', 'petersilie tk'], units: ['Pack'] }),
    item('tk-broetchen', 'Aufbackbrötchen', 'tiefkuehl', 'Croissant', { synonyms: ['tk-brötchen', 'brötchen tk'], units: ['Pack'] }),
    item('fischstaebchen', 'Fischstäbchen', 'tiefkuehl', 'Fish', { synonyms: ['fischstäbchen', 'schlemmerfilet'], pairing: ['kartoffeln', 'tk-spinat'], units: ['Pack'] }),
    item('eis', 'Eis', 'tiefkuehl', 'IceCreamCone', { synonyms: ['glace', 'speiseeis', 'eiscreme', 'eis am stiel'], units: ['Pack', 'L'] }),

    // ---- Snacks & Süßwaren ----
    item('schokolade', 'Schokolade', 'snacks-suesses', 'Candy', { synonyms: ['schoggi', 'tafel', 'zartbitter', 'vollmilchschokolade'], units: ['Tafel', 'Pack'] }),
    item('schokoriegel', 'Schokoriegel', 'snacks-suesses', 'Candy', { synonyms: ['riegel', 'kinderriegel', 'snickers', 'twix'], units: ['Pack', 'Stk'] }),
    item('kekse', 'Kekse', 'snacks-suesses', 'Cookie', { synonyms: ['keks', 'cookies', 'butterkekse', 'guetzli'], pairing: ['milch', 'kaffee'], units: ['Pack'] }),
    item('chips', 'Chips', 'snacks-suesses', 'Cookie', { synonyms: ['kartoffelchips', 'tortilla', 'nachos'], units: ['Pack'] }),
    item('salzstangen', 'Salzstangen', 'snacks-suesses', 'Cookie', { synonyms: ['brezelchen', 'salzgebäck'], units: ['Pack'] }),
    item('cracker', 'Cracker', 'snacks-suesses', 'Cookie', { synonyms: ['tuc', 'kräcker'], pairing: ['frischkaese', 'kaese'], units: ['Pack'] }),
    item('reiswaffeln', 'Reiswaffeln', 'snacks-suesses', 'Cookie', { synonyms: ['maiswaffeln'], units: ['Pack'] }),
    item('popcorn', 'Popcorn', 'snacks-suesses', 'Popcorn', { synonyms: ['pop-corn'], units: ['Pack'] }),
    item('gummibaerchen', 'Gummibärchen', 'snacks-suesses', 'Lollipop', { synonyms: ['gummibärchen', 'weingummi', 'haribo', 'süßigkeiten'], units: ['Pack'] }),
    item('nuesse', 'Nüsse', 'snacks-suesses', 'Nut', { synonyms: ['nüsse', 'mandeln', 'cashews', 'erdnüsse', 'walnüsse'], units: ['g', 'Pack'] }),
    item('studentenfutter', 'Studentenfutter', 'snacks-suesses', 'Nut', { synonyms: ['nussmix', 'trailmix'], units: ['Pack', 'g'] }),
    item('muesliriegel', 'Müsliriegel', 'snacks-suesses', 'Candy', { synonyms: ['proteinriegel', 'corny', 'snackriegel'], units: ['Pack', 'Stk'] }),

    // ---- Getränke ----
    item('wasser', 'Wasser', 'getraenke', 'GlassWater', { synonyms: ['mineralwasser', 'sprudel', 'stilles wasser'], units: ['Kasten', 'Flasche', 'L'] }),
    item('kaffee', 'Kaffee', 'getraenke', 'Coffee', { synonyms: ['kaffeepulver', 'bohnen', 'espresso', 'filterkaffee', 'pads'], pairing: ['milch', 'milchersatz', 'kekse'], units: ['Pack', 'g'] }),
    item('tee', 'Tee', 'getraenke', 'Coffee', { synonyms: ['teebeutel', 'schwarztee', 'kräutertee', 'grüntee'], pairing: ['honig', 'zitronen'], units: ['Pack'] }),
    item('kakao', 'Kakao', 'getraenke', 'Coffee', { synonyms: ['kaba', 'trinkschokolade', 'kakaopulver'], pairing: ['milch'], units: ['Pack', 'Dose'] }),
    item('orangensaft', 'Orangensaft', 'getraenke', 'CupSoda', { synonyms: ['o-saft', 'multivitaminsaft', 'saft'], units: ML }),
    item('apfelsaft', 'Apfelsaft', 'getraenke', 'CupSoda', { synonyms: ['naturtrüb', 'apfelsaftschorle'], units: ML }),
    item('schorle', 'Schorle', 'getraenke', 'GlassWater', { synonyms: ['apfelschorle', 'johannisbeerschorle'], units: ['Kasten', 'Flasche', 'L'] }),
    item('cola', 'Cola', 'getraenke', 'CupSoda', { synonyms: ['limonade', 'limo', 'fanta', 'sprite', 'spezi'], units: ['Flasche', 'Kasten', 'L'] }),
    item('eistee', 'Eistee', 'getraenke', 'CupSoda', { synonyms: ['icetea'], units: ['Flasche', 'L'] }),
    item('energydrink', 'Energy Drink', 'getraenke', 'CanSoda', { synonyms: ['energy-drink', 'red bull'], units: ['Dose', 'Pack'] }),
    item('sportgetraenk', 'Sportgetränk', 'getraenke', 'GlassWater', { synonyms: ['isodrink', 'elektrolyte'], units: ['Flasche'] }),
    item('sirup', 'Sirup', 'getraenke', 'Droplets', { synonyms: ['sirop', 'holundersirup', 'himbeersirup'], units: ['Flasche'] }),
    item('bier', 'Bier', 'getraenke', 'Beer', { synonyms: ['pils', 'radler', 'alkoholfreies bier'], units: ['Kasten', 'Flasche', 'Pack'] }),
    item('wein', 'Wein', 'getraenke', 'BottleWine', { synonyms: ['rotwein', 'weisswein', 'weißwein', 'rosé'], pairing: ['kaese', 'camembert'], units: ['Flasche'] }),
    item('sekt', 'Sekt / Prosecco', 'getraenke', 'Martini', { synonyms: ['prosecco', 'champagner', 'aperol'], units: ['Flasche'] }),

    // ---- Haushalt & Küche ----
    item('wc-papier', 'WC-Papier', 'haushalt', 'Toilet', { synonyms: ['klopapier', 'toilettenpapier'], units: ['Pack'] }),
    item('kuechenrolle', 'Küchenrolle', 'haushalt', 'Scroll', { synonyms: ['küchenrolle', 'haushaltsrolle', 'haushaltspapier', 'küchenpapier', 'küchentücher', 'zewa', 'krepp'], units: ['Pack'] }),
    item('servietten', 'Servietten', 'haushalt', 'Scroll', { units: ['Pack'] }),
    item('backpapier', 'Backpapier', 'haushalt', 'Scroll', { units: ['Pack', 'Rolle'] }),
    item('alufolie', 'Alufolie', 'haushalt', 'Scroll', { synonyms: ['aluminiumfolie', 'silberfolie'], units: ['Rolle'] }),
    item('frischhaltefolie', 'Frischhaltefolie', 'haushalt', 'Scroll', { synonyms: ['klarsichtfolie', 'plastikfolie', 'folie'], units: ['Rolle'] }),
    item('gefrierbeutel', 'Gefrierbeutel', 'haushalt', 'PaperBag', { synonyms: ['zip-beutel', 'frischhaltebeutel', 'butterbrotbeutel', 'brottüten', 'gefriertüten'], units: ['Pack'] }),
    item('muellbeutel', 'Müllbeutel', 'haushalt', 'Trash2', { synonyms: ['müllsäcke', 'kehrichtsäcke', 'abfallsäcke', 'biobeutel'], units: ['Rolle', 'Pack'] }),
    item('spuelmittel', 'Spülmittel', 'haushalt', 'SprayCan', { synonyms: ['abwaschmittel', 'spüli'], units: ['Flasche'] }),
    item('spuelmaschinentabs', 'Spülmaschinentabs', 'haushalt', 'Sparkles', { synonyms: ['geschirrspültabs', 'tabs', 'salz spülmaschine'], units: ['Pack'] }),
    item('klarspueler', 'Klarspüler', 'haushalt', 'Droplets', { units: ['Flasche'] }),
    item('waschmittel', 'Waschmittel', 'haushalt', 'WashingMachine', { synonyms: ['vollwaschmittel', 'colorwaschmittel', 'pods'], units: ['Pack', 'Flasche'] }),
    item('weichspueler', 'Weichspüler', 'haushalt', 'WashingMachine', { synonyms: ['hygienespüler'], units: ['Flasche'] }),
    item('putzmittel', 'Putzmittel', 'haushalt', 'SprayCan', { synonyms: ['allzweckreiniger', 'badreiniger', 'essigreiniger', 'wc-reiniger'], units: ['Flasche'] }),
    item('glasreiniger', 'Glasreiniger', 'haushalt', 'SprayCan', { synonyms: ['fensterreiniger'], units: ['Flasche'] }),
    item('schwaemme', 'Schwämme', 'haushalt', 'BrushCleaning', { synonyms: ['schwamm', 'putztücher', 'spüllappen', 'lappen'], units: ['Pack'] }),
    item('mikrofasertuecher', 'Mikrofasertücher', 'haushalt', 'BrushCleaning', { synonyms: ['putztuch', 'staubtuch'], units: ['Pack'] }),
    item('batterien', 'Batterien', 'haushalt', 'Battery', { synonyms: ['aa', 'aaa', 'knopfzellen'], units: ['Pack'] }),
    item('gluehbirnen', 'Glühbirnen / LED', 'haushalt', 'Lightbulb', { synonyms: ['glühbirne', 'led', 'leuchtmittel'], units: ['Stk', 'Pack'] }),
    item('kerzen', 'Kerzen', 'haushalt', 'Flame', { synonyms: ['teelichter', 'stabkerzen'], units: ['Pack'] }),
    item('katzenfutter', 'Katzenfutter', 'haushalt', 'Cat', { synonyms: ['katzenstreu', 'tierfutter', 'katzensnack'], units: ['Pack', 'Dose'] }),
    item('hundefutter', 'Hundefutter', 'haushalt', 'Dog', { synonyms: ['hundesnack', 'leckerli', 'tierfutter'], units: ['Pack', 'Dose'] }),
    item('geschirrspuelsalz', 'Spülmaschinensalz', 'haushalt', 'Sparkles', { synonyms: ['geschirrspülsalz', 'regeneriersalz', 'spülsalz'], units: ['Pack', 'kg'] }),
    item('entkalker', 'Entkalker', 'haushalt', 'Droplets', { synonyms: ['kaffeemaschinenentkalker', 'zitronensäure', 'kalkreiniger'], units: ['Flasche', 'Pack'] }),
    item('scheuermilch', 'Scheuermilch', 'haushalt', 'BrushCleaning', { synonyms: ['ceranfeldreiniger', 'backofenreiniger', 'entfetter', 'rohrreiniger'], units: ['Flasche'] }),
    item('bodenreiniger', 'Bodenreiniger', 'haushalt', 'MopSparkles', { synonyms: ['parkettreiniger', 'laminatreiniger', 'bodentücher', 'swiffer', 'wischmop'], units: ['Flasche', 'Pack'] }),
    item('fleckentferner', 'Fleckentferner', 'haushalt', 'WashingMachine', { synonyms: ['fleckenspray', 'gallseife', 'bleiche'], units: ['Flasche', 'Pack'] }),
    item('kaffeefilter', 'Kaffeefilter', 'haushalt', 'Coffee', { synonyms: ['filtertüten', 'filterpapier'], units: ['Pack'] }),
    item('feuerzeug', 'Feuerzeug / Streichhölzer', 'haushalt', 'Flame', { synonyms: ['streichhölzer', 'anzünder', 'grillkohle'], units: ['Pack', 'Stk'] }),

    // ---- Drogerie & Pflege ----
    item('seife', 'Seife', 'pflege', 'SoapDispenserDroplet', { synonyms: ['handseife', 'flüssigseife', 'seifenstück', 'waschlotion', 'stückseife'], units: ['Stk', 'Flasche', 'Nachfüllpack'] }),
    item('duschgel', 'Duschgel', 'pflege', 'ShowerHead', { synonyms: ['duschbad', 'duschcreme', 'duschschaum', 'bodywash'], units: ['Flasche'] }),
    item('shampoo', 'Shampoo', 'pflege', 'SoapDispenserDroplet', { synonyms: ['haarschampoo'], units: ['Flasche'] }),
    item('spuelung', 'Haarspülung', 'pflege', 'SoapDispenserDroplet', { synonyms: ['conditioner', 'haarkur'], units: ['Flasche'] }),
    item('deo', 'Deo', 'pflege', 'PerfumeBottle', { synonyms: ['deodorant', 'deospray', 'deoroller'], units: ['Stk', 'Dose'] }),
    item('haarspray', 'Haarspray', 'pflege', 'PerfumeBottle', { synonyms: ['haargel', 'haarwachs'], units: ['Dose', 'Stk'] }),
    item('bodylotion', 'Bodylotion', 'pflege', 'SoapDispenserDroplet', { synonyms: ['körperlotion', 'bodycream'], units: ['Flasche', 'Tube'] }),
    item('gesichtscreme', 'Gesichtscreme', 'pflege', 'Sparkles', { synonyms: ['tagescreme', 'nachtcreme', 'feuchtigkeitscreme'], units: ['Tiegel', 'Tube'] }),
    item('handcreme', 'Handcreme', 'pflege', 'SoapDispenserDroplet', { synonyms: ['lippenpflege', 'labello'], units: ['Tube', 'Stk'] }),
    item('sonnencreme', 'Sonnencreme', 'pflege', 'Sun', { synonyms: ['sonnenschutz', 'lsf'], units: ['Flasche', 'Tube'] }),
    item('zahnpasta', 'Zahnpasta', 'pflege', 'Toothbrush', { synonyms: ['zahncreme'], units: ['Tube'] }),
    item('zahnbuerste', 'Zahnbürste', 'pflege', 'Toothbrush', { synonyms: ['aufsätze', 'zahnbürsten'], units: ['Stk', 'Pack'] }),
    item('zahnseide', 'Zahnseide', 'pflege', 'Toothbrush', { synonyms: ['interdentalbürsten'], units: ['Pack'] }),
    item('mundspuelung', 'Mundspülung', 'pflege', 'Droplets', { synonyms: ['mundwasser'], units: ['Flasche'] }),
    item('rasierklingen', 'Rasierklingen', 'pflege', 'Sparkles', { synonyms: ['rasierer', 'rasierschaum'], units: ['Pack'] }),
    item('makeup', 'Make-up', 'pflege', 'PerfumeBottle', { synonyms: ['schminke', 'mascara', 'kosmetik'], units: STK }),
    item('wattepads', 'Wattepads', 'pflege', 'Sparkles', { synonyms: ['wattestäbchen', 'abschminkpads'], units: ['Pack'] }),
    item('feuchttuecher', 'Feuchttücher', 'pflege', 'Sparkles', { synonyms: ['feuchtes toilettenpapier'], units: ['Pack'] }),
    item('taschentuecher', 'Taschentücher', 'pflege', 'Scroll', { synonyms: ['tempo', 'kosmetiktücher'], units: ['Pack', 'Box'] }),
    item('pflaster', 'Pflaster', 'pflege', 'Bandage', { synonyms: ['verband', 'wundpflaster'], units: ['Pack'] }),
    item('desinfektionsmittel', 'Desinfektionsmittel', 'pflege', 'HeartPulse', { synonyms: ['desinfektion', 'händedesinfektion'], units: ['Flasche'] }),
    item('vitamine', 'Vitamine', 'pflege', 'Pill', { synonyms: ['magnesium', 'vitamin d', 'nahrungsergänzung'], units: ['Pack', 'Dose'] }),
    item('schmerztabletten', 'Schmerztabletten', 'pflege', 'PillBottle', { synonyms: ['ibuprofen', 'paracetamol', 'nasenspray', 'apotheke'], units: ['Pack'] }),
    item('badezusatz', 'Badezusatz', 'pflege', 'Bath', { synonyms: ['badesalz', 'badebombe', 'entspannungsbad', 'schaumbad'], units: ['Flasche', 'Pack'] }),
    item('damenhygiene', 'Hygieneartikel', 'pflege', 'HeartPulse', { synonyms: ['tampons', 'binden', 'slipeinlagen', 'intimpflege'], units: ['Pack'] }),
    item('kontaktlinsen', 'Kontaktlinsenlösung', 'pflege', 'Droplets', { synonyms: ['kontaktlinsen', 'augentropfen', 'brillenputztücher'], units: ['Flasche', 'Pack'] }),
    item('windeln', 'Windeln & Babypflege', 'pflege', 'HeartPulse', { synonyms: ['pampers', 'babyfeuchttücher', 'wundschutzcreme', 'babynahrung'], units: ['Pack'] }),

    // ---- Wohnen & Einrichtung ----
    item('kissen', 'Kissen', 'einrichtung', 'BedDouble', { synonyms: ['dekokissen', 'kopfkissen', 'kissenbezug'], units: STK }),
    item('decke', 'Decke', 'einrichtung', 'BedDouble', { synonyms: ['wolldecke', 'kuscheldecke', 'plaid'], units: STK }),
    item('bettwaesche', 'Bettwäsche', 'einrichtung', 'BedDouble', { synonyms: ['spannbettlaken', 'bettlaken'], units: ['Set', 'Stk'] }),
    item('handtuecher', 'Handtücher', 'einrichtung', 'TowelRack', { synonyms: ['duschtuch', 'badetuch', 'geschirrtuch'], units: ['Stk', 'Set'] }),
    item('vorhaenge', 'Vorhänge', 'einrichtung', 'Blinds', { synonyms: ['gardinen', 'rollo', 'plissee'], units: ['Stk', 'Set'] }),
    item('teppich', 'Teppich', 'einrichtung', 'Sofa', { synonyms: ['läufer', 'fußmatte'], units: STK }),
    item('bilderrahmen', 'Bilderrahmen', 'einrichtung', 'Frame', { synonyms: ['rahmen', 'poster'], units: STK }),
    item('lampe', 'Lampe', 'einrichtung', 'Lamp', { synonyms: ['stehlampe', 'tischlampe', 'dekolicht'], units: STK }),
    item('spiegel', 'Spiegel', 'einrichtung', 'MirrorRound', { synonyms: ['wandspiegel'], units: STK }),
    item('vase', 'Vase', 'einrichtung', 'PlantPot', { synonyms: ['blumenvase'], units: STK }),
    item('zimmerpflanze', 'Zimmerpflanze', 'einrichtung', 'PlantPot', { synonyms: ['pflanze', 'monstera', 'kaktus'], units: STK }),
    item('blumentopf', 'Blumentopf', 'einrichtung', 'PlantPot', { synonyms: ['übertopf', 'pflanztopf'], units: STK }),
    item('blumenerde', 'Blumenerde', 'einrichtung', 'Sprout', { synonyms: ['dünger', 'pflanzerde'], units: ['Sack', 'L'] }),
    item('duftkerze', 'Duftkerze', 'einrichtung', 'Flame', { synonyms: ['raumduft', 'duftstäbchen'], units: STK }),
    item('aufbewahrungsbox', 'Aufbewahrungsbox', 'einrichtung', 'Boxes', { synonyms: ['box', 'korb', 'kiste', 'organizer'], units: STK }),
    item('kleiderbuegel', 'Kleiderbügel', 'einrichtung', 'Shirt', { synonyms: ['bügel'], units: ['Pack', 'Stk'] }),
    item('werkzeug', 'Werkzeug', 'einrichtung', 'Wrench', { synonyms: ['hammer', 'zange', 'schraubenzieher', 'bohrer'], units: STK }),
    item('schrauben-duebel', 'Schrauben & Dübel', 'einrichtung', 'Screw', { synonyms: ['nägel', 'dübel', 'schrauben', 'bilderhaken'], units: ['Pack', 'Set'] }),
    item('klebeband', 'Klebeband', 'einrichtung', 'Package', { synonyms: ['tesa', 'paketband', 'panzertape', 'kleber'], units: ['Rolle', 'Stk'] }),
    item('verlaengerungskabel', 'Steckdosenleiste', 'einrichtung', 'Plug', { synonyms: ['verlängerungskabel', 'kabel', 'adapter', 'mehrfachsteckdose'], units: STK }),

    // ---- Sonstiges ----
    item('blumen', 'Blumen', 'sonstiges', 'Flower2', { synonyms: ['strauss', 'blumenstrauß', 'rosen', 'tulpen'], units: ['Strauß', 'Bund'] }),
    item('geschenkpapier', 'Geschenkpapier', 'sonstiges', 'Gift', { synonyms: ['geschenk', 'geschenkband', 'tüte'], units: ['Rolle', 'Stk'] }),
    item('grusskarte', 'Grußkarte', 'sonstiges', 'Mail', { synonyms: ['karte', 'geburtstagskarte', 'briefumschlag'], units: STK }),
    item('briefmarken', 'Briefmarken', 'sonstiges', 'Mail', { synonyms: ['marke', 'post'], units: ['Stk', 'Bogen'] }),
    item('schreibwaren', 'Schreibwaren', 'sonstiges', 'Pencil', { synonyms: ['stift', 'kugelschreiber', 'block', 'notizbuch', 'schere', 'klebestift', 'textmarker'], units: ['Stk', 'Pack'] }),
];

const byKey = new Map(SHOPPING_CATALOG.map(entry => [entry.key, entry]));

const STARTER_KEYS: Record<ShoppingListTemplate, string[]> = {
    lebensmittel: [
        'milch', 'eier', 'butter', 'brot', 'broetchen',
        'bananen', 'aepfel', 'tomaten', 'gurken', 'kartoffeln',
        'zwiebeln', 'kaese', 'joghurt', 'nudeln', 'kaffee',
    ],
    haushalt: [
        'wc-papier', 'kuechenrolle', 'muellbeutel', 'spuelmittel', 'spuelmaschinentabs',
        'waschmittel', 'putzmittel', 'schwaemme', 'backpapier', 'seife',
        'shampoo', 'duschgel', 'zahnpasta', 'batterien', 'gluehbirnen',
    ],
    einrichtung: [
        'kissen', 'decke', 'bettwaesche', 'handtuecher', 'lampe',
        'bilderrahmen', 'spiegel', 'vase', 'zimmerpflanze', 'blumentopf',
        'duftkerze', 'aufbewahrungsbox', 'kleiderbuegel', 'schrauben-duebel', 'verlaengerungskabel',
    ],
    custom: [
        'milch', 'brot', 'eier', 'aepfel', 'kaffee',
        'wc-papier', 'kuechenrolle', 'seife', 'zahnpasta', 'muellbeutel',
        'blumen', 'kerzen', 'batterien', 'geschenkpapier', 'klebeband',
    ],
};

/** Fold German umlauts & ß for forgiving search matching (kaese -> käse). */
function foldGerman(text: string): string {
    return text
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss');
}

function foldGermanSimple(text: string): string {
    return text
        .toLowerCase()
        .replace(/ä/g, 'a')
        .replace(/ö/g, 'o')
        .replace(/ü/g, 'u')
        .replace(/ß/g, 'ss');
}

/** Normalize free text to a stable catalog key (`custom:<slug>`). */
export function normalizeKey(name: string): string {
    const slug = foldGerman(name.trim())
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return `custom:${slug || 'artikel'}`;
}

/** Find a catalog entry by key (undefined for custom items). */
export function getCatalogItem(key: string): CatalogItem | undefined {
    return byKey.get(key);
}

export interface CatalogSearchResult {
    entry: CatalogItem | null;
    /** Display name for the tile (catalog name or free text). */
    name: string;
    /** Key to store (`catalog_key`). */
    key: string;
    isCustom: boolean;
}

function toSearchResult(entry: CatalogItem): CatalogSearchResult {
    return { entry, name: entry.name, key: entry.key, isCustom: false };
}

/** Curated starter suggestions tailored to the list template. */
export function getStarterSuggestions(
    template: ShoppingListTemplate = 'lebensmittel',
    exclude?: Set<string>,
    limit = 15,
): CatalogSearchResult[] {
    const preferred = STARTER_KEYS[template] ?? STARTER_KEYS.lebensmittel;
    const seen = new Set<string>();
    const results: CatalogSearchResult[] = [];

    for (const key of preferred) {
        if (exclude?.has(key) || seen.has(key)) continue;
        const entry = byKey.get(key);
        if (!entry) continue;
        seen.add(key);
        results.push(toSearchResult(entry));
        if (results.length >= limit) return results;
    }

    for (const entry of SHOPPING_CATALOG) {
        if (exclude?.has(entry.key) || seen.has(entry.key)) continue;
        seen.add(entry.key);
        results.push(toSearchResult(entry));
        if (results.length >= limit) break;
    }

    return results;
}

/** All catalog items in a single category, sorted alphabetically (German). */
export function getCatalogByCategory(
    category: ShoppingCategoryId,
    exclude?: Set<string>,
): CatalogSearchResult[] {
    return SHOPPING_CATALOG
        .filter(entry => entry.category === category && !exclude?.has(entry.key))
        .sort((a, b) => a.name.localeCompare(b.name, 'de'))
        .map(toSearchResult);
}

/** Generic packaging/qualifier words ignored during smart token matching. */
const TOKEN_STOP_WORDS = new Set([
    'bio', 'neu', 'xxl', 'xl', 'gross', 'groß', 'klein', 'mini', 'extra',
    'frisch', 'frische', 'frischer', 'frisches', 'fein', 'feine',
    'klassik', 'classic', 'original', 'natur', 'light', 'zero',
    'ohne', 'mit', 'oder', 'und', 'fuer', 'für', 'zum', 'zur', 'von', 'aus',
    'pack', 'packung', 'dose', 'glas', 'flasche', 'beutel', 'tube', 'rolle',
    'stk', 'stueck', 'stück', 'mix', 'set',
]);

const NUMBER_OR_UNIT_TOKEN_RE = /^\d+([.,]\d+)?(er|g|kg|ml|l|m|cm|mm|stk|x)?$/i;

/**
 * Split free-text item names into meaningful tokens for compound/multi-item
 * matching (e.g. "Seife/Duschgel" -> ["Seife", "Duschgel"],
 * "Zewa Haushaltsrolle 4er" -> ["Zewa", "Haushaltsrolle"]).
 */
export function tokenizeShoppingText(text: string): string[] {
    return text
        .split(/[/\\&+,;()[\]|:–—\-\s]+/)
        .map(token => token.trim())
        .filter(token => {
            if (!token || token.length < 2) return false;
            if (NUMBER_OR_UNIT_TOKEN_RE.test(token)) return false;
            const folded = foldGerman(token);
            return !TOKEN_STOP_WORDS.has(token.toLowerCase()) && !TOKEN_STOP_WORDS.has(folded);
        });
}

const exactMatchIndex = new Map<string, CatalogItem>();

function registerExact(term: string, entry: CatalogItem): void {
    const raw = term.trim().toLowerCase();
    if (!raw) return;
    const fold = foldGerman(raw);
    const simple = foldGermanSimple(raw);
    if (!exactMatchIndex.has(raw)) exactMatchIndex.set(raw, entry);
    if (!exactMatchIndex.has(fold)) exactMatchIndex.set(fold, entry);
    if (!exactMatchIndex.has(simple)) exactMatchIndex.set(simple, entry);
}

// Pass 1: primary display names (highest precedence)
for (const entry of SHOPPING_CATALOG) {
    registerExact(entry.name, entry);
}
// Pass 2: synonyms
for (const entry of SHOPPING_CATALOG) {
    if (entry.synonyms) {
        for (const syn of entry.synonyms) {
            registerExact(syn, entry);
        }
    }
}
// Pass 3: stable catalog keys
for (const entry of SHOPPING_CATALOG) {
    registerExact(entry.key, entry);
}

interface CompoundTerm {
    fold: string;
    simple: string;
    len: number;
    entry: CatalogItem;
}

const compoundTerms: CompoundTerm[] = [];
const seenCompound = new Set<string>();

function registerCompound(term: string, entry: CatalogItem): void {
    const fold = foldGerman(term.trim());
    const simple = foldGermanSimple(term.trim());
    if (fold.length < 4) return;
    const sig = `${fold}::${entry.key}`;
    if (seenCompound.has(sig)) return;
    seenCompound.add(sig);
    compoundTerms.push({ fold, simple, len: fold.length, entry });
}

for (const entry of SHOPPING_CATALOG) {
    registerCompound(entry.name, entry);
    if (entry.synonyms) {
        for (const syn of entry.synonyms) {
            registerCompound(syn, entry);
        }
    }
}
compoundTerms.sort((a, b) => b.len - a.len);

function lookupExact(text: string): CatalogItem | undefined {
    const raw = text.trim().toLowerCase();
    if (!raw) return undefined;
    return (
        exactMatchIndex.get(raw) ??
        exactMatchIndex.get(foldGerman(raw)) ??
        exactMatchIndex.get(foldGermanSimple(raw))
    );
}

function isGuardedHomograph(termFold: string, tokenFold: string): boolean {
    if (termFold === 'wein' && tokenFold.endsWith('schwein')) return true;
    if (termFold === 'lauch' && tokenFold.endsWith('schlauch')) return true;
    if (termFold === 'reis' && /(p|k)reis$/i.test(tokenFold)) return true;
    return false;
}

/**
 * Intelligently resolve a shopping item to its best matching catalog entry.
 * Works for direct catalog keys, legacy `custom:*` rows renamed/re-entered
 * before a catalog expansion, compound German nouns ("Kräuterfrischkäse"),
 * inflections ("Frischhaltefolien"), and multi-item text ("Seife/Duschgel").
 */
export function resolveCatalogMatch(
    catalogKey?: string | null,
    name?: string | null,
): CatalogItem | undefined {
    // 1. Direct catalog key lookup
    if (catalogKey) {
        const direct = byKey.get(catalogKey);
        if (direct) return direct;
    }

    // 2. Effective display text (fallback to custom slug if name is missing)
    const effectiveText =
        name?.trim() ||
        (catalogKey?.startsWith('custom:') ? catalogKey.slice(7).replace(/-/g, ' ').trim() : '');
    if (!effectiveText) return undefined;

    // 3. Full-text exact / umlaut-folded lookup
    const fullMatch = lookupExact(effectiveText);
    if (fullMatch) return fullMatch;

    // 4. Tokenized lookup (adjacent bigrams, then single tokens left-to-right)
    const tokens = tokenizeShoppingText(effectiveText);
    for (let i = 0; i < tokens.length - 1; i++) {
        const bigramMatch = lookupExact(`${tokens[i]} ${tokens[i + 1]}`);
        if (bigramMatch) return bigramMatch;
    }
    for (const token of tokens) {
        const tokenMatch = lookupExact(token);
        if (tokenMatch) return tokenMatch;
    }

    // 5. Compound / inflection matching across tokens (suffix > prefix > substring)
    let bestSuffix: { len: number; entry: CatalogItem } | null = null;
    let bestPrefix: { len: number; entry: CatalogItem } | null = null;
    let bestSub: { len: number; entry: CatalogItem } | null = null;

    for (const token of tokens) {
        const tokenFold = foldGerman(token);
        const tokenSimple = foldGermanSimple(token);

        for (const term of compoundTerms) {
            if (isGuardedHomograph(term.fold, tokenFold)) continue;

            // Tier 1: German head-noun suffix match (len >= 4)
            if (
                tokenFold.endsWith(term.fold) ||
                tokenSimple.endsWith(term.simple)
            ) {
                if (!bestSuffix || term.len > bestSuffix.len) {
                    bestSuffix = { len: term.len, entry: term.entry };
                }
                continue;
            }

            // Tier 2: German plural/inflection prefix match (len >= 5, short tail)
            if (
                term.len >= 5 &&
                tokenFold.length <= term.len + 3 &&
                (tokenFold.startsWith(term.fold) || tokenSimple.startsWith(term.simple))
            ) {
                if (!bestPrefix || term.len > bestPrefix.len) {
                    bestPrefix = { len: term.len, entry: term.entry };
                }
                continue;
            }

            // Tier 3: Substring match (len >= 5)
            if (
                term.len >= 5 &&
                (tokenFold.includes(term.fold) || tokenSimple.includes(term.simple))
            ) {
                if (!bestSub || term.len > bestSub.len) {
                    bestSub = { len: term.len, entry: term.entry };
                }
            }
        }
    }

    return bestSuffix?.entry ?? bestPrefix?.entry ?? bestSub?.entry;
}

/**
 * Group list/pantry items by supermarket/template aisle order and sort
 * items alphabetically (German) inside each category.
 */
export function groupItemsByCategory<T extends { category: string; name: string; catalog_key?: string }>(
    items: T[],
    template?: ShoppingListTemplate,
): Array<{ category: ShoppingCategory; items: T[] }> {
    const grouped = new Map<ShoppingCategoryId, T[]>();
    for (const row of items) {
        const id = resolveEffectiveCategory(row);
        const list = grouped.get(id);
        if (list) list.push(row);
        else grouped.set(id, [row]);
    }

    const ordered: Array<{ category: ShoppingCategory; items: T[] }> = [];
    for (const category of getOrderedCategories(template)) {
        const rows = grouped.get(category.id);
        if (!rows || rows.length === 0) continue;
        ordered.push({
            category,
            items: [...rows].sort((a, b) => a.name.localeCompare(b.name, 'de')),
        });
    }
    return ordered;
}

const CATEGORY_KEYWORD_RULES: Array<{ category: ShoppingCategoryId; pattern: RegExp }> = [
    { category: 'tiefkuehl', pattern: /\b(tk|tiefkühl|tiefkuehl|eis|pizza|pommes|frozen)\b/i },
    { category: 'pflege', pattern: /(seife|shampoo|spülung|spuelung|dusch|badezusatz|badesalz|creme|lotion|deo|zahn|rasier|makeup|make-up|watte|taschentuch|taschentücher|pflaster|desinfektion|vitamin|tablette|apotheke|sonnencreme|tampon|binden|windel|kontaktlinse)/i },
    { category: 'haushalt', pattern: /(papier|rolle|haushaltsrolle|beutel|müll|muell|spül|spuel|wasch|putz|reiniger|entkalker|scheuermilch|swiffer|kaffeefilter|schwamm|lappen|batterie|glühbirne|gluehbirne|kerze|katze|hund|futter|folie|klarsichtfolie|serviette)/i },
    { category: 'einrichtung', pattern: /(kissen|decke|bettwäsche|handtuch|vorhang|gardine|teppich|rahmen|lampe|spiegel|vase|pflanze|topf|erde|box|kiste|korb|bügel|werkzeug|schraube|dübel|kabel|stecker|klebeband|regal|stuhl|tisch|sofa)/i },
    { category: 'getraenke', pattern: /(saft|wasser|\btee\b|kräutertee|schwarztee|grüntee|kaffee|espresso|bier|wein|sekt|cola|limo|schorle|drink|sirup|kakao)/i },
    { category: 'milch-kaese', pattern: /(milch|käse|kaese|joghurt|jogurt|butter|quark|sahne|skyr|feta|mozzarella|\bei\b|\beier\b|pudding)/i },
    { category: 'brot-gebaeck', pattern: /(brot|brötchen|broetchen|toast|baguette|croissant|brezel|kuchen|torte|muffin|donut|wrap|teig)/i },
    { category: 'fleisch-fisch', pattern: /(fleisch|wurst|schinken|salami|hähnchen|haehnchen|pute|rind|schwein|lachs|fisch|garnele|thunfisch|tofu|falafel|hummus|vegan|veggie|burger)/i },
    { category: 'obst-gemuese', pattern: /(apfel|äpfel|banane|birne|beere|orange|zitrone|traube|melone|mango|kiwi|tomate|gurke|karotte|möhre|kartoffel|zwiebel|knoblauch|paprika|salat|spinat|brokkoli|kürbis|pilz|kräuter|avocado)/i },
    { category: 'snacks-suesses', pattern: /(schoko|chips|keks|cookie|popcorn|gummi|nuss|nüsse|nuesse|riegel|cracker|snack|bonbon|süß)/i },
    { category: 'getreide', pattern: /(nudel|pasta|spaghetti|reis|mehl|zucker|müsli|muesli|hafer|couscous|quinoa|linse|backpulver|hefe|gnocchi)/i },
    { category: 'vorrat-konserven', pattern: /(soße|sosse|sauce|pesto|\böl\b|\boel\b|olivenöl|rapsöl|essig|ketchup|senf|mayo|brühe|bruehe|gewürz|gewuerz|salz|pfeffer|curry|zimt|honig|marmelade|konfitüre|kerne|saaten|körner|koerner|croutons|dressing|oliven|dose|glas)/i },
];

function inferCategoryFromKeywords(text: string): ShoppingCategoryId | undefined {
    const trimmed = text.trim();
    if (!trimmed) return undefined;
    for (const rule of CATEGORY_KEYWORD_RULES) {
        if (rule.pattern.test(trimmed)) return rule.category;
    }
    return undefined;
}

/**
 * Resolve the effective category for a stored list or pantry item:
 * 1. Canonical category when `catalog_key` is a known catalog entry.
 * 2. Preserves explicit non-'sonstiges' categories on custom items.
 * 3. Smart catalog match (name/tokens/compounds) for legacy 'sonstiges' rows.
 * 4. Keyword rule fallback.
 * 5. 'sonstiges'.
 */
export function resolveEffectiveCategory(item: {
    catalog_key?: string | null;
    name: string;
    category?: string | null;
}): ShoppingCategoryId {
    if (item.catalog_key) {
        const direct = byKey.get(item.catalog_key);
        if (direct) return direct.category;
    }

    if (
        item.category &&
        item.category !== 'sonstiges' &&
        categoryById.has(item.category as ShoppingCategoryId)
    ) {
        return item.category as ShoppingCategoryId;
    }

    const matched = resolveCatalogMatch(item.catalog_key, item.name);
    if (matched) return matched.category;

    const keywordCat = inferCategoryFromKeywords(item.name);
    if (keywordCat) return keywordCat;

    return 'sonstiges';
}

/** Best-guess category for free-text custom items. */
export function inferCategoryForText(
    text: string,
    template: ShoppingListTemplate = 'lebensmittel',
): ShoppingCategoryId {
    const trimmed = text.trim();
    if (trimmed) {
        const matched = resolveCatalogMatch(null, trimmed);
        if (matched && matched.category !== 'sonstiges') return matched.category;

        const keywordCat = inferCategoryFromKeywords(trimmed);
        if (keywordCat) return keywordCat;
    }
    if (template === 'haushalt') return 'haushalt';
    if (template === 'einrichtung') return 'einrichtung';
    return 'sonstiges';
}

function matchScore(candidate: string, qRaw: string, qFold: string, qSimple: string): number {
    const cRaw = candidate.toLowerCase();
    const cFold = foldGerman(candidate);
    const cSimple = foldGermanSimple(candidate);

    if (cRaw === qRaw || cFold === qFold || cSimple === qSimple) return 0;
    if (cRaw.startsWith(qRaw) || cFold.startsWith(qFold) || cSimple.startsWith(qSimple)) return 1;
    if (cRaw.includes(qRaw) || cFold.includes(qFold) || cSimple.includes(qSimple)) return 2;
    return -1;
}

/**
 * Bring!-style smart search: umlaut-tolerant prefix/substring match over
 * names + synonyms, catalog hits first, then the free-text fallback so
 * the user can always add exactly what they typed.
 */
export function searchCatalog(
    query: string,
    exclude?: Set<string>,
    options?: { template?: ShoppingListTemplate; limit?: number },
): CatalogSearchResult[] {
    const limit = options?.limit ?? 18;
    const qRaw = query.trim().toLowerCase();
    if (!qRaw) {
        return getStarterSuggestions(options?.template, exclude, Math.min(limit, 15));
    }

    const qFold = foldGerman(qRaw);
    const qSimple = foldGermanSimple(qRaw);
    const tokens = tokenizeShoppingText(query);
    const multiTokens = tokens.length >= 2
        ? tokens.map(t => ({ raw: t.toLowerCase(), fold: foldGerman(t), simple: foldGermanSimple(t) }))
        : [];
    const scored: { entry: CatalogItem; score: number }[] = [];

    for (const entry of SHOPPING_CATALOG) {
        if (exclude?.has(entry.key)) continue;
        let best = matchScore(entry.name, qRaw, qFold, qSimple);
        if (entry.synonyms) {
            for (const syn of entry.synonyms) {
                const s = matchScore(syn, qRaw, qFold, qSimple);
                if (s >= 0 && (best < 0 || s < best)) best = s;
            }
        }
        // Multi-token fallback (e.g. "Seife/Duschgel" surfaces both Seife and Duschgel)
        if (best < 0 && multiTokens.length > 0) {
            for (const tk of multiTokens) {
                const sName = matchScore(entry.name, tk.raw, tk.fold, tk.simple);
                if (sName === 0 && (best < 0 || 3 < best)) best = 3;
                else if (sName === 1 && (best < 0 || 4 < best)) best = 4;
                if (entry.synonyms) {
                    for (const syn of entry.synonyms) {
                        const sSyn = matchScore(syn, tk.raw, tk.fold, tk.simple);
                        if (sSyn === 0 && (best < 0 || 3 < best)) best = 3;
                        else if (sSyn === 1 && (best < 0 || 4 < best)) best = 4;
                    }
                }
            }
        }
        if (best >= 0) scored.push({ entry, score: best });
    }

    scored.sort((a, b) => a.score - b.score || a.entry.name.localeCompare(b.entry.name, 'de'));
    const results: CatalogSearchResult[] = scored.slice(0, limit).map(({ entry }) => toSearchResult(entry));

    // Free-text fallback: always allow adding exactly what was typed.
    const exactKnown = scored.some(
        ({ entry, score }) => score === 0 && foldGerman(entry.name) === qFold,
    );
    if (!exactKnown) {
        results.push({ entry: null, name: query.trim(), key: normalizeKey(query), isCustom: true });
    }
    return results;
}

/** "Das passt zu …" pairings for an article (catalog keys only). */
export function getPairings(key: string, exclude?: Set<string>): CatalogItem[] {
    const entry = byKey.get(key);
    if (!entry?.pairing) return [];
    return entry.pairing
        .map(k => byKey.get(k))
        .filter((candidate): candidate is CatalogItem => !!candidate && !exclude?.has(candidate.key));
}

/** Category of a key (catalog entry or 'sonstiges' for custom items). */
export function categoryOfKey(key: string): ShoppingCategoryId {
    return byKey.get(key)?.category ?? 'sonstiges';
}

/** Display name of a key, falling back to the stored item name. */
export function nameOfKey(key: string, fallback: string): string {
    return byKey.get(key)?.name ?? fallback;
}

/** Recently bought catalog keys, most recent first (for "Zuletzt verwendet"). */
export function recentKeys<T extends { catalog_key: string }>(boughtRows: T[], limit = 12): string[] {
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const row of boughtRows) {
        if (!seen.has(row.catalog_key)) {
            seen.add(row.catalog_key);
            keys.push(row.catalog_key);
        }
        if (keys.length >= limit) break;
    }
    return keys;
}

/** Human-readable amount line for a tile ("2 x 500 g", "Bio", …). */
export function formatAmount(item: { quantity: number; unit: string; note: string }): string | undefined {
    const qty = Number(item.quantity);
    const qtyStr = Number.isInteger(qty) ? String(qty) : String(qty);
    const parts = [qtyStr, item.unit, item.note].map(p => (p || '').trim()).filter(Boolean);
    if (parts.length === 0) return undefined;
    if (parts.length >= 2 && /^\d/.test(parts[1])) return `${parts[0]} x ${parts.slice(1).join(' ')}`;
    return parts.join(' ');
}
