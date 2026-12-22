/**
 * Server-side German shopping catalog & category resolver.
 * Mirrors the key/category conventions of `src/data/shoppingCatalog.ts`
 * so items created by OpenClaw / MCP automatically receive matching
 * `catalog_key` values (linking icons, pairings & pantry history) and
 * supermarket aisle categories.
 */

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

interface CatalogSeed {
    key: string;
    name: string;
    category: ShoppingCategoryId;
    synonyms?: string[];
}

const CATALOG_SEEDS: CatalogSeed[] = [
    // Obst & Gemüse
    { key: 'aepfel', name: 'Äpfel', category: 'obst-gemuese', synonyms: ['apfel', 'äpfel'] },
    { key: 'bananen', name: 'Bananen', category: 'obst-gemuese', synonyms: ['banane'] },
    { key: 'orangen', name: 'Orangen', category: 'obst-gemuese', synonyms: ['orange', 'mandarinen', 'clementinen'] },
    { key: 'zitronen', name: 'Zitronen', category: 'obst-gemuese', synonyms: ['zitrone', 'limette', 'limetten'] },
    { key: 'trauben', name: 'Trauben', category: 'obst-gemuese', synonyms: ['weintrauben'] },
    { key: 'beeren', name: 'Beeren', category: 'obst-gemuese', synonyms: ['erdbeeren', 'himbeeren', 'blaubeeren', 'heidelbeeren', 'brombeeren'] },
    { key: 'avocado', name: 'Avocado', category: 'obst-gemuese', synonyms: ['avocados'] },
    { key: 'tomaten', name: 'Tomaten', category: 'obst-gemuese', synonyms: ['tomate', 'cherrytomaten', 'cocktailtomaten', 'rispentomaten'] },
    { key: 'gurken', name: 'Gurke', category: 'obst-gemuese', synonyms: ['gurken', 'salatgurke', 'schlangengurke'] },
    { key: 'paprika', name: 'Paprika', category: 'obst-gemuese', synonyms: ['gemüsepaprika'] },
    { key: 'karotten', name: 'Karotten', category: 'obst-gemuese', synonyms: ['möhren', 'möhre', 'karotte', 'rüben'] },
    { key: 'zwiebeln', name: 'Zwiebeln', category: 'obst-gemuese', synonyms: ['zwiebel', 'schalotten', 'frühlingszwiebeln'] },
    { key: 'knoblauch', name: 'Knoblauch', category: 'obst-gemuese', synonyms: ['knoblauchzehe'] },
    { key: 'kartoffeln', name: 'Kartoffeln', category: 'obst-gemuese', synonyms: ['kartoffel', 'süßkartoffel', 'süßkartoffeln'] },
    { key: 'salat', name: 'Salat', category: 'obst-gemuese', synonyms: ['eisbergsalat', 'kopfsalat', 'feldsalat', 'rucola', 'romana'] },
    { key: 'spinat', name: 'Spinat', category: 'obst-gemuese', synonyms: ['babyspinat', 'blattspinat'] },
    { key: 'brokkoli', name: 'Brokkoli', category: 'obst-gemuese', synonyms: ['blumenkohl'] },
    { key: 'zucchini', name: 'Zucchini', category: 'obst-gemuese' },
    { key: 'champignons', name: 'Champignons', category: 'obst-gemuese', synonyms: ['pilze', 'pilz'] },
    { key: 'ingwer', name: 'Ingwer', category: 'obst-gemuese' },
    { key: 'kraeuter', name: 'Frische Kräuter', category: 'obst-gemuese', synonyms: ['basilikum', 'petersilie', 'schnittlauch', 'koriander', 'minze', 'kräuter'] },

    // Brot & Gebäck
    { key: 'brot', name: 'Brot', category: 'brot-gebaeck', synonyms: ['vollkornbrot', 'mischbrot', 'bauernbrot', 'sauerteigbrot', 'schwarzbrot'] },
    { key: 'broetchen', name: 'Brötchen', category: 'brot-gebaeck', synonyms: ['brötchen', 'semmel', 'semmeln', 'schrippen'] },
    { key: 'toast', name: 'Toast', category: 'brot-gebaeck', synonyms: ['toastbrot', 'vollkorntoast'] },
    { key: 'croissant', name: 'Croissant', category: 'brot-gebaeck', synonyms: ['croissants'] },
    { key: 'baguette', name: 'Baguette', category: 'brot-gebaeck', synonyms: ['ciabatta'] },
    { key: 'laugengebaeck', name: 'Brezel', category: 'brot-gebaeck', synonyms: ['brezeln', 'laugenstange', 'laugenbrötchen'] },
    { key: 'kuchen', name: 'Kuchen', category: 'brot-gebaeck', synonyms: ['torte', 'gebäck', 'muffin', 'muffins'] },

    // Milch, Eier & Käse
    { key: 'milch', name: 'Milch', category: 'milch-kaese', synonyms: ['vollmilch', 'h-milch', 'frischmilch', 'biomilch'] },
    { key: 'milchersatz', name: 'Hafermilch', category: 'milch-kaese', synonyms: ['haferdrink', 'sojamilch', 'mandelmilch', 'pflanzenmilch'] },
    { key: 'butter', name: 'Butter', category: 'milch-kaese', synonyms: ['margarine', 'streichfett'] },
    { key: 'eier', name: 'Eier', category: 'milch-kaese', synonyms: ['ei', 'bio-eier', 'freilandeier'] },
    { key: 'joghurt', name: 'Joghurt', category: 'milch-kaese', synonyms: ['naturjoghurt', 'skyr', 'griechischer joghurt'] },
    { key: 'quark', name: 'Quark', category: 'milch-kaese', synonyms: ['magerquark', 'speisequark'] },
    { key: 'sahne', name: 'Sahne', category: 'milch-kaese', synonyms: ['schlagsahne', 'kochsahne', 'crème fraîche', 'creme fraiche', 'schmand'] },
    { key: 'frischkaese', name: 'Frischkäse', category: 'milch-kaese', synonyms: ['frischkäse', 'philadelphia', 'ricotta', 'mascarpone'] },
    { key: 'kaese', name: 'Käse', category: 'milch-kaese', synonyms: ['käse', 'gouda', 'emmentaler', 'cheddar', 'bergkäse', 'schnittkäse'] },
    { key: 'reibekaese', name: 'Reibekäse', category: 'milch-kaese', synonyms: ['reibekäse', 'streukäse', 'gratinkäse'] },
    { key: 'parmesan', name: 'Parmesan', category: 'milch-kaese', synonyms: ['pecorino', 'grana padano'] },
    { key: 'mozzarella', name: 'Mozzarella', category: 'milch-kaese', synonyms: ['burrata'] },
    { key: 'feta', name: 'Feta', category: 'milch-kaese', synonyms: ['schafskäse', 'hirtenkäse'] },

    // Fleisch & Fisch
    { key: 'haehnchen', name: 'Hähnchen', category: 'fleisch-fisch', synonyms: ['hähnchenbrust', 'hühnchen', 'geflügel', 'pute', 'putenbrust'] },
    { key: 'hackfleisch', name: 'Hackfleisch', category: 'fleisch-fisch', synonyms: ['rinderhack', 'hack'] },
    { key: 'rindfleisch', name: 'Rindfleisch', category: 'fleisch-fisch', synonyms: ['steak', 'gulasch'] },
    { key: 'wurst', name: 'Wurst', category: 'fleisch-fisch', synonyms: ['salami', 'aufschnitt', 'wiener', 'bratwurst'] },
    { key: 'schinken', name: 'Schinken', category: 'fleisch-fisch', synonyms: ['kochschinken', 'prosciutto', 'serrano'] },
    { key: 'speck', name: 'Speck', category: 'fleisch-fisch', synonyms: ['bacon'] },
    { key: 'lachs', name: 'Lachs', category: 'fleisch-fisch', synonyms: ['räucherlachs', 'lachsfilet'] },
    { key: 'fisch', name: 'Fisch', category: 'fleisch-fisch', synonyms: ['fischfilet', 'kabeljau', 'thunfisch', 'forelle'] },
    { key: 'garnelen', name: 'Garnelen', category: 'fleisch-fisch', synonyms: ['shrimps', 'scampi'] },
    { key: 'tofu', name: 'Tofu', category: 'fleisch-fisch', synonyms: ['räuchertofu', 'tempeh'] },

    // Getreide & Backen
    { key: 'nudeln', name: 'Nudeln', category: 'getreide', synonyms: ['pasta', 'penne', 'fusilli', 'tagliatelle', 'macaroni'] },
    { key: 'spaghetti', name: 'Spaghetti', category: 'getreide' },
    { key: 'reis', name: 'Reis', category: 'getreide', synonyms: ['basmatireis', 'jasminreis', 'risottoreis'] },
    { key: 'mehl', name: 'Mehl', category: 'getreide', synonyms: ['weizenmehl', 'dinkelmehl'] },
    { key: 'zucker', name: 'Zucker', category: 'getreide', synonyms: ['puderzucker', 'rohrzucker', 'vanillezucker'] },
    { key: 'haferflocken', name: 'Haferflocken', category: 'getreide', synonyms: ['porridge', 'oats'] },
    { key: 'muesli', name: 'Müsli', category: 'getreide', synonyms: ['müsli', 'granola', 'cornflakes'] },
    { key: 'backpulver', name: 'Backpulver', category: 'getreide', synonyms: ['natron', 'hefe', 'trockenhefe'] },
    { key: 'couscous', name: 'Couscous', category: 'getreide', synonyms: ['bulgur', 'quinoa'] },
    { key: 'linsen', name: 'Linsen', category: 'getreide', synonyms: ['rote linsen'] },

    // Vorrat, Soßen & Gewürze
    { key: 'tomatensauce', name: 'Tomatensauce', category: 'vorrat-konserven', synonyms: ['passata', 'tomatensosse', 'pizzatomaten'] },
    { key: 'dosentomaten', name: 'Dosentomaten', category: 'vorrat-konserven', synonyms: ['gehackte tomaten', 'tomaten dose'] },
    { key: 'tomatenmark', name: 'Tomatenmark', category: 'vorrat-konserven', synonyms: ['tomatenpüree'] },
    { key: 'pesto', name: 'Pesto', category: 'vorrat-konserven', synonyms: ['pesto verde', 'pesto rosso'] },
    { key: 'kokosmilch', name: 'Kokosmilch', category: 'vorrat-konserven' },
    { key: 'kichererbsen', name: 'Kichererbsen', category: 'vorrat-konserven' },
    { key: 'kidneybohnen', name: 'Kidneybohnen', category: 'vorrat-konserven', synonyms: ['bohnen dose'] },
    { key: 'mais-dose', name: 'Mais (Dose)', category: 'vorrat-konserven', synonyms: ['dosenmais', 'mais'] },
    { key: 'gemuesebruehe', name: 'Gemüsebrühe', category: 'vorrat-konserven', synonyms: ['brühe', 'bouillon'] },
    { key: 'olivenoel', name: 'Olivenöl', category: 'vorrat-konserven', synonyms: ['olivenöl', 'öl', 'oel', 'sonnenblumenöl', 'rapsöl'] },
    { key: 'essig', name: 'Essig', category: 'vorrat-konserven', synonyms: ['balsamico', 'apfelessig'] },
    { key: 'sojasauce', name: 'Sojasauce', category: 'vorrat-konserven', synonyms: ['sojasoße', 'teriyaki'] },
    { key: 'ketchup', name: 'Ketchup', category: 'vorrat-konserven' },
    { key: 'mayonnaise', name: 'Mayonnaise', category: 'vorrat-konserven', synonyms: ['mayo', 'remoulade'] },
    { key: 'senf', name: 'Senf', category: 'vorrat-konserven' },
    { key: 'brotaufstrich-konfituere', name: 'Konfitüre', category: 'vorrat-konserven', synonyms: ['konfitüre', 'marmelade', 'aufstrich'] },
    { key: 'honig', name: 'Honig', category: 'vorrat-konserven' },
    { key: 'nuss-nougat-creme', name: 'Nutella / Schokocreme', category: 'vorrat-konserven', synonyms: ['nutella', 'schokocreme', 'nuss-nougat'] },
    { key: 'erdnussbutter', name: 'Erdnussbutter', category: 'vorrat-konserven', synonyms: ['erdnussmus', 'mandelmus'] },
    { key: 'gewuerze-salz', name: 'Salz', category: 'vorrat-konserven', synonyms: ['meersalz', 'jodsalz'] },
    { key: 'gewuerze-pfeffer', name: 'Pfeffer', category: 'vorrat-konserven' },
    { key: 'salatkerne', name: 'Salatkerne', category: 'vorrat-konserven', synonyms: ['kerne', 'kernemix', 'salatkerne mix', 'sonnenblumenkerne', 'kürbiskerne', 'pinienkerne', 'salattopping'] },
    { key: 'samen-saaten', name: 'Samen & Saaten', category: 'vorrat-konserven', synonyms: ['chiasamen', 'chia', 'leinsamen', 'sesam', 'hanfsamen'] },
    { key: 'croutons', name: 'Croutons', category: 'vorrat-konserven', synonyms: ['röstzwiebeln', 'salatcroutons'] },
    { key: 'salatdressing', name: 'Salatdressing', category: 'vorrat-konserven', synonyms: ['dressing', 'vinaigrette', 'balsamicocreme'] },
    { key: 'oliven', name: 'Oliven', category: 'vorrat-konserven', synonyms: ['kapern', 'peperoni', 'antipasti'] },
    { key: 'gewuerzgurken', name: 'Gewürzgurken', category: 'vorrat-konserven', synonyms: ['essiggurken', 'cornichons'] },

    // Tiefkühl
    { key: 'pizza', name: 'TK-Pizza', category: 'tiefkuehl', synonyms: ['pizza', 'tiefkühlpizza', 'flammkuchen'] },
    { key: 'tk-pommes', name: 'Pommes (TK)', category: 'tiefkuehl', synonyms: ['pommes', 'fritten', 'kroketten'] },
    { key: 'tk-gemuese', name: 'TK-Gemüse', category: 'tiefkuehl', synonyms: ['tiefkühlgemüse', 'erbsen'] },
    { key: 'tk-spinat', name: 'TK-Spinat', category: 'tiefkuehl', synonyms: ['rahmspinat'] },
    { key: 'tk-beeren', name: 'TK-Beeren', category: 'tiefkuehl', synonyms: ['tiefkühlbeeren', 'beerenmix'] },
    { key: 'fischstaebchen', name: 'Fischstäbchen', category: 'tiefkuehl', synonyms: ['fischstäbchen', 'schlemmerfilet'] },
    { key: 'eis', name: 'Eis', category: 'tiefkuehl', synonyms: ['speiseeis', 'eiscreme', 'eis am stiel'] },

    // Snacks & Süßes
    { key: 'schokolade', name: 'Schokolade', category: 'snacks-suesses', synonyms: ['schoggi', 'zartbitter', 'vollmilchschokolade'] },
    { key: 'schokoriegel', name: 'Schokoriegel', category: 'snacks-suesses', synonyms: ['kinderriegel', 'snickers', 'twix'] },
    { key: 'kekse', name: 'Kekse', category: 'snacks-suesses', synonyms: ['keks', 'cookies', 'butterkekse'] },
    { key: 'chips', name: 'Chips', category: 'snacks-suesses', synonyms: ['kartoffelchips', 'tortilla', 'nachos'] },
    { key: 'nuesse', name: 'Nüsse', category: 'snacks-suesses', synonyms: ['nüsse', 'mandeln', 'cashews', 'erdnüsse', 'walnüsse'] },
    { key: 'studentenfutter', name: 'Studentenfutter', category: 'snacks-suesses', synonyms: ['nussmix'] },
    { key: 'popcorn', name: 'Popcorn', category: 'snacks-suesses' },
    { key: 'gummibaerchen', name: 'Gummibärchen', category: 'snacks-suesses', synonyms: ['haribo', 'weingummi', 'süßigkeiten'] },

    // Getränke
    { key: 'wasser', name: 'Wasser', category: 'getraenke', synonyms: ['mineralwasser', 'sprudel', 'stilles wasser'] },
    { key: 'kaffee', name: 'Kaffee', category: 'getraenke', synonyms: ['kaffeepulver', 'kaffeebohnen', 'espresso', 'filterkaffee', 'kaffeepads'] },
    { key: 'tee', name: 'Tee', category: 'getraenke', synonyms: ['teebeutel', 'schwarztee', 'kräutertee', 'grüntee'] },
    { key: 'orangensaft', name: 'Orangensaft', category: 'getraenke', synonyms: ['o-saft', 'multivitaminsaft', 'saft'] },
    { key: 'apfelsaft', name: 'Apfelsaft', category: 'getraenke' },
    { key: 'schorle', name: 'Schorle', category: 'getraenke', synonyms: ['apfelschorle'] },
    { key: 'cola', name: 'Cola', category: 'getraenke', synonyms: ['limonade', 'limo', 'fanta', 'sprite', 'spezi'] },
    { key: 'bier', name: 'Bier', category: 'getraenke', synonyms: ['pils', 'radler'] },
    { key: 'wein', name: 'Wein', category: 'getraenke', synonyms: ['rotwein', 'weisswein', 'weißwein', 'rosé'] },
    { key: 'sekt', name: 'Sekt / Prosecco', category: 'getraenke', synonyms: ['prosecco', 'champagner', 'aperol'] },

    // Haushalt & Küche
    { key: 'wc-papier', name: 'WC-Papier', category: 'haushalt', synonyms: ['klopapier', 'toilettenpapier'] },
    { key: 'kuechenrolle', name: 'Küchenrolle', category: 'haushalt', synonyms: ['küchenrolle', 'haushaltsrolle', 'haushaltspapier', 'küchenpapier', 'küchentücher', 'zewa', 'krepp'] },
    { key: 'servietten', name: 'Servietten', category: 'haushalt' },
    { key: 'backpapier', name: 'Backpapier', category: 'haushalt' },
    { key: 'alufolie', name: 'Alufolie', category: 'haushalt', synonyms: ['aluminiumfolie', 'silberfolie'] },
    { key: 'frischhaltefolie', name: 'Frischhaltefolie', category: 'haushalt', synonyms: ['klarsichtfolie', 'plastikfolie', 'folie'] },
    { key: 'gefrierbeutel', name: 'Gefrierbeutel', category: 'haushalt', synonyms: ['zip-beutel', 'frischhaltebeutel', 'butterbrotbeutel'] },
    { key: 'muellbeutel', name: 'Müllbeutel', category: 'haushalt', synonyms: ['müllsäcke', 'abfallsäcke', 'biobeutel'] },
    { key: 'spuelmittel', name: 'Spülmittel', category: 'haushalt', synonyms: ['abwaschmittel', 'spüli'] },
    { key: 'spuelmaschinentabs', name: 'Spülmaschinentabs', category: 'haushalt', synonyms: ['geschirrspültabs', 'tabs'] },
    { key: 'klarspueler', name: 'Klarspüler', category: 'haushalt' },
    { key: 'waschmittel', name: 'Waschmittel', category: 'haushalt', synonyms: ['vollwaschmittel', 'colorwaschmittel'] },
    { key: 'weichspueler', name: 'Weichspüler', category: 'haushalt', synonyms: ['hygienespüler'] },
    { key: 'putzmittel', name: 'Putzmittel', category: 'haushalt', synonyms: ['allzweckreiniger', 'badreiniger', 'essigreiniger', 'wc-reiniger'] },
    { key: 'glasreiniger', name: 'Glasreiniger', category: 'haushalt', synonyms: ['fensterreiniger'] },
    { key: 'schwaemme', name: 'Schwämme', category: 'haushalt', synonyms: ['schwamm', 'putztücher', 'spüllappen', 'lappen'] },
    { key: 'batterien', name: 'Batterien', category: 'haushalt' },
    { key: 'gluehbirnen', name: 'Glühbirnen / LED', category: 'haushalt', synonyms: ['glühbirne', 'led', 'leuchtmittel'] },
    { key: 'kerzen', name: 'Kerzen', category: 'haushalt', synonyms: ['teelichter'] },
    { key: 'katzenfutter', name: 'Katzenfutter', category: 'haushalt', synonyms: ['katzenstreu'] },
    { key: 'hundefutter', name: 'Hundefutter', category: 'haushalt' },

    // Drogerie & Pflege
    { key: 'seife', name: 'Seife', category: 'pflege', synonyms: ['handseife', 'flüssigseife', 'seifenstück', 'waschlotion', 'stückseife'] },
    { key: 'duschgel', name: 'Duschgel', category: 'pflege', synonyms: ['duschbad', 'duschcreme', 'duschschaum', 'bodywash'] },
    { key: 'shampoo', name: 'Shampoo', category: 'pflege', synonyms: ['haarschampoo'] },
    { key: 'spuelung', name: 'Haarspülung', category: 'pflege', synonyms: ['conditioner', 'haarkur'] },
    { key: 'deo', name: 'Deo', category: 'pflege', synonyms: ['deodorant', 'deospray', 'deoroller'] },
    { key: 'zahnpasta', name: 'Zahnpasta', category: 'pflege', synonyms: ['zahncreme'] },
    { key: 'zahnbuerste', name: 'Zahnbürste', category: 'pflege', synonyms: ['zahnbürsten', 'aufsätze'] },
    { key: 'zahnseide', name: 'Zahnseide', category: 'pflege' },
    { key: 'mundspuelung', name: 'Mundspülung', category: 'pflege', synonyms: ['mundwasser'] },
    { key: 'bodylotion', name: 'Bodylotion', category: 'pflege', synonyms: ['körperlotion'] },
    { key: 'gesichtscreme', name: 'Gesichtscreme', category: 'pflege', synonyms: ['tagescreme', 'nachtcreme'] },
    { key: 'handcreme', name: 'Handcreme', category: 'pflege', synonyms: ['lippenpflege', 'labello'] },
    { key: 'sonnencreme', name: 'Sonnencreme', category: 'pflege', synonyms: ['sonnenschutz'] },
    { key: 'rasierklingen', name: 'Rasierklingen', category: 'pflege', synonyms: ['rasierer', 'rasierschaum'] },
    { key: 'wattepads', name: 'Wattepads', category: 'pflege', synonyms: ['wattestäbchen'] },
    { key: 'feuchttuecher', name: 'Feuchttücher', category: 'pflege' },
    { key: 'taschentuecher', name: 'Taschentücher', category: 'pflege', synonyms: ['tempo', 'kosmetiktücher'] },
    { key: 'pflaster', name: 'Pflaster', category: 'pflege', synonyms: ['verband', 'wundpflaster'] },
    { key: 'desinfektionsmittel', name: 'Desinfektionsmittel', category: 'pflege', synonyms: ['desinfektion'] },
    { key: 'vitamine', name: 'Vitamine', category: 'pflege', synonyms: ['magnesium', 'nahrungsergänzung'] },
    { key: 'schmerztabletten', name: 'Schmerztabletten', category: 'pflege', synonyms: ['ibuprofen', 'paracetamol', 'nasenspray'] },

    // Wohnen & Einrichtung
    { key: 'kissen', name: 'Kissen', category: 'einrichtung', synonyms: ['dekokissen', 'kopfkissen'] },
    { key: 'decke', name: 'Decke', category: 'einrichtung', synonyms: ['wolldecke', 'bettdecke'] },
    { key: 'handtuch', name: 'Handtuch', category: 'einrichtung', synonyms: ['handtücher', 'badetuch'] },
    { key: 'pflanze', name: 'Pflanze', category: 'einrichtung', synonyms: ['blumentopf', 'blumen'] },
];

const KEYWORD_FALLBACKS: { re: RegExp; category: ShoppingCategoryId }[] = [
    { re: /(reiniger|putz|spuel|wasch|folie|beutel|tuecher|papier|schwamm|lappen|muell|abfall)/i, category: 'haushalt' },
    { re: /(seife|dusch|shampoo|creme|lotion|zahn|deo|rasier|hygiene|bade|pflaster|tabletten)/i, category: 'pflege' },
    { re: /(saft|tee|kaffee|wasser|limo|cola|bier|wein|sekt|drink|schorle)/i, category: 'getraenke' },
    { re: /(kaese|milch|joghurt|quark|butter|sahne|frischkaese)/i, category: 'milch-kaese' },
    { re: /(brot|broetchen|semmel|toast|kuchen|torte|gebäck|gebaeck)/i, category: 'brot-gebaeck' },
    { re: /(salat|apfel|aepfel|beere|tomat|gurk|paprika|karott|moehr|zwiebel|kartoffel|gemuese|obst)/i, category: 'obst-gemuese' },
    { re: /(kerne|samen|saaten|sauce|sosse|gewuerz|dressing|essig|oel|dose|konserve)/i, category: 'vorrat-konserven' },
    { re: /(schoko|keks|chip|snack|nuss|nuesse|bonbon|gummi)/i, category: 'snacks-suesses' },
    { re: /(tk-|tiefkuehl|gefrier|eis\b)/i, category: 'tiefkuehl' },
    { re: /(kissen|decke|lampe|regal|spiegel|vorhang|handtuch|vase|pflanz)/i, category: 'einrichtung' },
];

const TOKEN_STOP_WORDS = new Set([
    'bio', 'neu', 'xxl', 'xl', 'gross', 'klein', 'mini', 'extra',
    'frisch', 'frische', 'frischer', 'frisches', 'fein', 'feine',
    'klassik', 'classic', 'original', 'natur', 'light', 'zero',
    'ohne', 'mit', 'oder', 'und', 'fuer', 'zum', 'zur', 'von', 'aus',
    'pack', 'packung', 'dose', 'glas', 'flasche', 'beutel', 'tube', 'rolle',
    'stk', 'stueck', 'mix', 'set',
]);

const NUMBER_OR_UNIT_TOKEN_RE = /^\d+([.,]\d+)?(er|g|kg|ml|l|m|cm|mm|stk|x)?$/i;

export function foldGerman(text: string): string {
    return text
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/é|è|ê/g, 'e')
        .replace(/á|à|â/g, 'a');
}

export function normalizeCustomKey(name: string): string {
    const slug = foldGerman(name)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
    return `custom:${slug || 'artikel'}`;
}

function tokenize(text: string): string[] {
    return text
        .split(/[/\\&+,;()[\]|:–—\-\s]+/)
        .map((token) => token.trim())
        .filter((token) => {
            if (token.length < 2) return false;
            if (NUMBER_OR_UNIT_TOKEN_RE.test(token)) return false;
            return !TOKEN_STOP_WORDS.has(foldGerman(token));
        });
}

const byKey = new Map<string, CatalogSeed>();
const exactIndex = new Map<string, CatalogSeed>();
const compoundTerms: { fold: string; entry: CatalogSeed }[] = [];

for (const entry of CATALOG_SEEDS) {
    byKey.set(entry.key, entry);
    const names = [entry.name, ...(entry.synonyms ?? []), entry.key];
    for (const term of names) {
        const lower = term.trim().toLowerCase();
        const folded = foldGerman(lower);
        if (!exactIndex.has(lower)) exactIndex.set(lower, entry);
        if (!exactIndex.has(folded)) exactIndex.set(folded, entry);
    }
    for (const term of [entry.name, ...(entry.synonyms ?? [])]) {
        const folded = foldGerman(term.trim());
        if (folded.length >= 4) {
            compoundTerms.push({ fold: folded, entry });
        }
    }
}
compoundTerms.sort((a, b) => b.fold.length - a.fold.length);

function findCatalogEntry(name: string): CatalogSeed | undefined {
    const trimmed = name.trim();
    if (!trimmed) return undefined;

    const lower = trimmed.toLowerCase();
    const folded = foldGerman(lower);
    const direct = exactIndex.get(lower) ?? exactIndex.get(folded);
    if (direct) return direct;

    // Multi-token lookup (e.g. "Seife/Duschgel", "Zewa Haushaltsrolle 4er")
    const tokens = tokenize(trimmed);
    for (const token of tokens) {
        const tFold = foldGerman(token);
        const tokenHit = exactIndex.get(token.toLowerCase()) ?? exactIndex.get(tFold);
        if (tokenHit) return tokenHit;
    }

    // Compound German noun lookup (guarding common homographs)
    for (const token of tokens) {
        const tFold = foldGerman(token);
        if (tFold.length < 5) continue;
        for (const { fold, entry } of compoundTerms) {
            if (fold === 'wein' && tFold.includes('schwein')) continue;
            if (fold === 'spezi' && tFold.startsWith('spezial')) continue;
            if (fold === 'lauch' && tFold.includes('schlauch')) continue;
            if (fold === 'reis' && /(p|k)reis/.test(tFold)) continue;
            if (tFold.includes(fold) || (tFold.length >= 6 && fold.startsWith(tFold))) {
                return entry;
            }
        }
    }

    return undefined;
}

function defaultCategoryForTemplate(template?: string): ShoppingCategoryId {
    if (template === 'haushalt') return 'haushalt';
    if (template === 'einrichtung') return 'einrichtung';
    return 'sonstiges';
}

export interface ResolvedShoppingMeta {
    catalog_key: string;
    category: ShoppingCategoryId;
    matchedCatalogName: string | null;
}

/**
 * Resolve `catalog_key` and `category` for an item name supplied by an agent.
 */
export function resolveShoppingItemMeta(
    name: string,
    options?: { catalogKey?: string; category?: string; template?: string },
): ResolvedShoppingMeta {
    const explicitKey = options?.catalogKey?.trim();
    const explicitCategory = options?.category?.trim() as ShoppingCategoryId | undefined;

    if (explicitKey) {
        const directEntry = byKey.get(explicitKey);
        if (directEntry) {
            return {
                catalog_key: directEntry.key,
                category: explicitCategory || directEntry.category,
                matchedCatalogName: directEntry.name,
            };
        }
    }

    const matched = findCatalogEntry(name);
    if (matched) {
        return {
            catalog_key: explicitKey || matched.key,
            category: explicitCategory || matched.category,
            matchedCatalogName: matched.name,
        };
    }

    const folded = foldGerman(name);
    const keywordCategory = KEYWORD_FALLBACKS.find((rule) => rule.re.test(folded))?.category;

    return {
        catalog_key: explicitKey || normalizeCustomKey(name),
        category: explicitCategory || keywordCategory || defaultCategoryForTemplate(options?.template),
        matchedCatalogName: null,
    };
}
