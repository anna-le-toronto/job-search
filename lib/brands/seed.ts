import type { BrandSeed } from "./types";

/**
 * Seed list for Market Intelligence. Editable — swap freely; any new
 * entries get inserted on the next POST /api/brands/seed.
 *
 * ATS tokens below have been live-probed against the real endpoints.
 * The rest are intentionally left without an atsProvider, so the
 * scanner marks them `manual_source_needed` and the UI shows a clean
 * "Check manually →" chip with a deep link to the careers page.
 *
 *   greenhouse: atsToken is the board token in
 *     https://boards-api.greenhouse.io/v1/boards/<token>/jobs
 *   lever:      https://api.lever.co/v0/postings/<slug>?mode=json
 *   ashby:      https://api.ashbyhq.com/posting-api/job-board/<slug>
 *
 * To onboard a new brand to scanning:
 *   1. find its careers page
 *   2. look at the URL or network tab for the ATS board token
 *   3. add atsProvider + atsToken here and re-POST /api/brands/seed
 */
export const BRAND_SEEDS: BrandSeed[] = [
  // --- Verified ATS tokens (10) ---
  { slug: "olipop",        name: "Olipop",         category: "Functional soda",   careersUrl: "https://drinkolipop.com/careers",               atsProvider: "greenhouse", atsToken: "olipop",         watchlist: true },
  { slug: "ag1",           name: "AG1 (Athletic Greens)", category: "Supplements", careersUrl: "https://drinkag1.com/careers",                 atsProvider: "greenhouse", atsToken: "ag1" },
  { slug: "liquiddeath",   name: "Liquid Death",   category: "Water",             careersUrl: "https://liquiddeath.com/pages/careers",         atsProvider: "greenhouse", atsToken: "liquiddeath" },
  { slug: "david",         name: "David Protein",  category: "Protein bars",      careersUrl: "https://davidprotein.com/pages/careers",        atsProvider: "greenhouse", atsToken: "david" },
  { slug: "bloom",         name: "Bloom Nutrition", category: "Supplements",      careersUrl: "https://bloomnu.com/pages/careers",             atsProvider: "greenhouse", atsToken: "bloom" },
  { slug: "gts",           name: "GT's Living Foods", category: "Kombucha",       careersUrl: "https://gtslivingfoods.com/pages/careers",      atsProvider: "greenhouse", atsToken: "gtslivingfoods" },
  { slug: "onceuponafarm", name: "Once Upon a Farm", category: "Kids food",       careersUrl: "https://onceuponafarmorganics.com/pages/careers", atsProvider: "lever",    atsToken: "onceuponafarm" },
  { slug: "unreal",        name: "Unreal",         category: "Candy",             careersUrl: "https://unrealsnacks.com/pages/careers",        atsProvider: "greenhouse", atsToken: "unrealsnacks" },
  { slug: "seed",          name: "Seed Health",    category: "Probiotics",        careersUrl: "https://seed.com/careers",                      atsProvider: "greenhouse", atsToken: "seed" },
  { slug: "prime",         name: "Prime",          category: "Sports drinks",                                                                  atsProvider: "ashby",      atsToken: "prime" },

  // --- Manual-source brands (token not yet verified) ---
  { slug: "poppi",         name: "Poppi",          category: "Functional soda",   careersUrl: "https://drinkpoppi.com/pages/careers",        watchlist: true, notes: "ATS token unverified — check careers page." },
  { slug: "celsius",       name: "Celsius",        category: "Energy drinks",     careersUrl: "https://www.celsius.com/careers/" },
  { slug: "lmnt",          name: "LMNT",           category: "Electrolytes",      careersUrl: "https://drinklmnt.com/pages/careers" },
  { slug: "magicspoon",    name: "Magic Spoon",    category: "Cereal",            careersUrl: "https://magicspoon.com/pages/careers" },
  { slug: "rxbar",         name: "RXBAR",          category: "Protein bars",      notes: "Owned by Kellanova — careers may route through parent." },
  { slug: "huel",          name: "Huel",           category: "Meal replacement",  careersUrl: "https://huel.com/pages/careers" },
  { slug: "soylent",       name: "Soylent",        category: "Meal replacement",  careersUrl: "https://soylent.com/pages/careers" },
  { slug: "ritual",        name: "Ritual",         category: "Supplements",       careersUrl: "https://ritual.com/careers" },
  { slug: "healthade",     name: "Health-Ade",     category: "Kombucha",          careersUrl: "https://health-ade.com/pages/careers" },
  { slug: "suja",          name: "Suja",           category: "Juice / shots",     careersUrl: "https://sujaorganic.com/pages/careers" },
  { slug: "koia",          name: "Koia",           category: "Protein drinks",    careersUrl: "https://drinkkoia.com/pages/careers" },
  { slug: "chobani",       name: "Chobani",        category: "Yogurt",            careersUrl: "https://careers.chobani.com",                atsProvider: "workday" },
  { slug: "oatly",         name: "Oatly",          category: "Plant milk",        careersUrl: "https://www.oatly.com/careers",              atsProvider: "workday" },
  { slug: "califia",       name: "Califia Farms",  category: "Plant milk",        careersUrl: "https://www.califiafarms.com/careers" },
  { slug: "spindrift",     name: "Spindrift",      category: "Seltzer",           careersUrl: "https://spindriftfresh.com/pages/careers" },
  { slug: "waterloo",      name: "Waterloo",       category: "Seltzer",           careersUrl: "https://www.drinkwaterloo.com/careers" },
  { slug: "simplemills",   name: "Simple Mills",   category: "Baking / snacks",   careersUrl: "https://www.simplemills.com/careers" },
  { slug: "lesserevil",    name: "LesserEvil",     category: "Snacks",            careersUrl: "https://lesserevil.com/pages/careers" },
  { slug: "hu",            name: "Hu Kitchen",     category: "Chocolate / snacks", careersUrl: "https://hukitchen.com/pages/careers",        notes: "Owned by Mondelēz." },
  { slug: "foursigmatic",  name: "Four Sigmatic",  category: "Functional coffee", careersUrl: "https://us.foursigmatic.com/pages/careers" },
  { slug: "chamberlain",   name: "Chamberlain Coffee", category: "Coffee",        careersUrl: "https://chamberlaincoffee.com/pages/careers" },
  { slug: "graza",         name: "Graza",          category: "Olive oil",         careersUrl: "https://graza.co/pages/careers",             watchlist: true },
  { slug: "middaysquares", name: "Mid-Day Squares", category: "Chocolate",        careersUrl: "https://middaysquares.com/pages/careers" },
  { slug: "smartsweets",   name: "SmartSweets",    category: "Candy",             careersUrl: "https://smartsweets.com/pages/careers" },
  { slug: "goodles",       name: "Goodles",        category: "Pasta",             careersUrl: "https://goodles.com/pages/careers" },
  { slug: "halotop",       name: "Halo Top",       category: "Ice cream",         notes: "Owned by Wells — careers route to parent." },
  { slug: "bulletproof",   name: "Bulletproof",    category: "Coffee / supps",    careersUrl: "https://www.bulletproof.com/pages/careers" },
  { slug: "vitalproteins", name: "Vital Proteins", category: "Collagen",          careersUrl: "https://www.vitalproteins.com/pages/careers", notes: "Owned by Nestlé." },
  { slug: "maryruth",      name: "MaryRuth Organics", category: "Supplements",    careersUrl: "https://www.maryruthorganics.com/pages/careers" },
  { slug: "needed",        name: "Needed",         category: "Supplements",       careersUrl: "https://thisisneeded.com/pages/careers" },
  { slug: "justingredients", name: "Just Ingredients", category: "Supplements",   careersUrl: "https://justingredients.us/pages/careers" },
];
