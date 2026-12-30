// surgicals.lk — static redesign interactivity
// Implements the quote-cart spine and WhatsApp-first CTAs from the design spec.

const WHATSAPP_NUMBER = "94718208654";  // Galle WhatsApp
const WHATSAPP_COLOMBO = "94719669666"; // Colombo WhatsApp

// Escape untrusted strings before inserting into HTML (XSS defense).
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
}

const PRODUCT_CATEGORIES = {
  "mobility-aids": "Mobility Aids",
  furniture: "Hospital Furniture",
  diagnostics: "Diagnostics",
  supports: "Supports & Braces",
  beds: "Beds & Mattresses",
  surgical: "Surgical",
  "home-care": "Home Care"
};

// Products surfaced first on the page — the most-requested items.
const FEATURED_SKUS = [
  // Priced products first, so the fast-moving rail shows prices up front.
  "WC01", "WC04", "WC03", "MG1016", "CO06", "CO01", "CO03", "BD03",
  "SI10", "SI04", "SI09", "KT01", "KT02", "KT03", "SI01", "SI02", "SI03", "SI07", "SI08", "SI06", "SI05",
  // Then the most-requested products that are priced on request.
  "SG02", "SG03", "CN01", "DM01", "DM07", "DI02", "DM02"
];

// Search synonym tables. Tokens added to each product's haystack so visitors can find products
// by category, alternate names, brand names, or related terms — not just the literal title.
const CATEGORY_KEYWORDS = {
  "mobility-aids": ["mobility", "rehab", "rehabilitation"],
  furniture: ["hospital furniture", "ward furniture", "medical furniture"],
  diagnostics: ["diagnostic", "monitoring", "vitals"],
  supports: ["orthopaedic", "orthopedic", "brace", "splint", "support belt"],
  beds: ["mattress", "bedding"],
  surgical: ["surgical instrument", "ot instrument", "operation theatre"],
  "home-care": ["home care", "elder care", "personal care"]
};
const SKU_PREFIX_KEYWORDS = {
  WC: ["wheelchair", "wheel chair", "wc"],
  CO: ["commode", "toilet chair"],
  CN: ["cane", "stick", "walking stick", "walking aid"],
  CR: ["crutch", "crutches", "walking aid"],
  WF: ["walker", "rollator", "zimmer", "zimmer frame", "walking frame"],
  MG10: ["hospital bed", "patient bed", "icu bed", "ward bed", "manual bed"],
  MG20: ["examination table", "exam table", "examination couch", "exam couch", "treatment table"],
  MG40: ["trolley", "stretcher", "gurney", "transport trolley", "patient trolley"],
  DM: ["diagnostic", "monitor"],
  SU: ["orthopaedic support", "brace", "splint", "support"],
  BD: ["mattress", "ripple mattress", "anti-bedsore", "anti bedsore", "pressure relief", "decubitus"],
  DI: ["adult diaper", "diapers", "incontinence", "adult pants", "adult brief", "underwear"],
  SG: ["surgical", "ot instrument", "operation theatre"],
  SI: ["surgical instrument", "ot instrument", "stainless steel instrument", "forceps"],
  KT: ["kidney tray", "kidney dish", "emesis basin"],
  HC: ["home care"],
  IV: ["iv cannula", "intravenous", "cannula", "venflon", "branula", "drip"],
  CT: ["catheter", "urinary catheter", "urology"],
  AN: ["airway", "anaesthesia", "anesthesia", "intubation", "tube"],
  CV: ["cardiac", "cardiothoracic", "heart valve", "valve repair"],
  NS: ["neurosurgery", "neuro", "csf", "shunt"],
  RS: ["respiratory", "oxygen therapy", "breathing"]
};
// Specific extras for individual products
const SKU_KEYWORDS = {
  MG2010: ["gynaecological", "gynecological", "obgyn", "ob-gyn", "ob gyn", "labour bed", "labor bed", "delivery bed"],
  MG2011: ["tilt table", "trendelenburg"],
  MG2012: ["examination bed", "treatment couch"],
  MG2013A: ["examination bed with cabinet", "exam bed cabinet"],
  MG2014: ["gynaecological", "gynecological", "obgyn", "delivery bed"],
  MG2015: ["examination bed"],
  MG4010: ["transport trolley", "patient stretcher"],
  MG4011: ["transport trolley"],
  MG4012: ["transfer trolley", "removable top"],
  MG4013: ["stretcher trolley", "removable top"],
  MG4017: ["recovery trolley", "post-op trolley"],
  MG4019: ["recovery trolley", "post-op trolley"],
  MG1016: ["three function bed", "icu bed manual"],
  MG1017: ["five function bed", "hydraulic bed", "icu bed hydraulic"],
  MG1022: ["electric bed", "motorised bed", "motorized bed", "powered bed"],
  DM01: ["bp", "bp monitor", "blood pressure", "sphygmomanometer", "norditalia"],
  DM02: ["thermometer", "infrared", "non-contact", "non contact", "fever", "berrcom"],
  DM03: ["stethoscope", "littmann", "3m", "classic iii"],
  DM04: ["glucose meter", "glucometer", "diabetes", "blood sugar", "freestyle", "optium", "accu-chek", "accu chek", "vivachek", "ino", "ketone"],
  DM07: ["oximeter", "spo2", "oxygen saturation", "fingertip pulse oximeter", "x1805"],
  SU01: ["clavicle brace", "shoulder support", "shoulder brace", "dyna"],
  SU02: ["arm sling", "shoulder sling", "dyna"],
  SU03: ["cervical collar", "neck brace", "neck collar", "soft collar", "dyna"],
  SU04: ["lumbar support", "back brace", "back support", "lumbar belt", "i-m"],
  HC01: ["suction unit", "phlegm suction", "respiratory", "9e-a"],
  HC02: ["facial steamer", "benice", "bns-016"],
  HC03: ["diabetic shoes", "diabetic footwear", "beta", "diabetic sandals"],
  HC04: ["resistance bands", "rehabilitation bands", "texstretch", "physio bands", "exercise bands"],
  IV01: ["14g", "16g", "18g", "20g", "22g", "24g", "26g", "gauge", "injection port", "winged cannula"],
  CT01: ["silicone foley", "foley catheter", "all silicone", "long term catheter", "indwelling"],
  CT02: ["foley", "latex catheter", "balloon catheter", "2 way", "two way"],
  CT03: ["cvc", "central line", "triple lumen", "seldinger", "7fr", "icu"],
  AN01: ["endotracheal", "et tube", "ett", "murphy eye", "cuffed tube", "oral nasal"],
  AN02: ["double lumen", "dlt", "endobronchial", "one lung ventilation", "lung isolation", "thoracic", "robertshaw"],
  CV01: ["annuloplasty", "mitral valve", "tricuspid valve", "valve ring", "cardiac implant"],
  NS01: ["hydrocephalus", "csf shunt", "vp shunt", "shunt valve", "flow regulating"],
  RS01: ["nasal cannula", "oxygen cannula", "nasal prongs", "oxygen tubing", "o2"],
  RS02: ["nebulizer", "nebuliser", "nebulizer mask", "aerosol mask", "asthma", "inhalation"],
  DM08: ["bp cuff", "blood pressure cuff", "pediatric cuff", "paediatric", "child cuff", "nibp"],
  SG01: ["orthopaedic implant", "bone plates", "bone screws", "k wire", "cerclage"],
  SG02: ["hemorrhoidal stapler", "hemorrhoid stapler", "haemorrhoidal", "panther"],
  SG03: ["linear cutter stapler", "surgical stapler", "panther"],
  SG04: ["stapler reload", "linear cutter reload", "panther"]
};

// Furniture spec sheets — derived from the MG product line photos.
const FURNITURE_SPECS = {
  MG1010: { material: "Epoxy Powder Coated Steel", dimensions: "L 2100 × W 970 × H 540 mm", features: ["Two-section back & knee adjustment", "Collapsible side rails", "Optional baggage rack"] },
  MG1011: { material: "Epoxy Powder Coated Steel", dimensions: "L 2100 × W 970 × H 540 mm", features: ["Head section adjustment", "Collapsible side rails"] },
  MG1012: { material: "Epoxy Powder Coated Steel", dimensions: "L 2100 × W 970 × H 540 mm", features: ["Head section adjustment", "Collapsible side rails", "Designed for home use"] },
  MG1013: { material: "Epoxy Powder Coated Steel", dimensions: "L 2100 × W 970 × H 540 mm", features: ["Two-section back & knee adjustment", "Collapsible side rails", "Designed for home use"] },
  MG1014: { material: "Stainless Steel", dimensions: "L 1850 × W 810 × H 630 mm", features: ["Stainless steel frame", "Head section adjustment"] },
  MG1015: { material: "Epoxy Powder Coated Steel", dimensions: "L 1850 × W 810 × H 630 mm", features: ["Flat patient surface", "Steel frame with head/foot panels"] },
  MG1016: { material: "Epoxy Powder Coated Steel", dimensions: "L 2130 × W 910 × H 430–700 mm", features: ["Three-section adjustment", "Manual crank operation", "Height adjustable", "Collapsible side rails"] },
  MG1017: { material: "Epoxy Powder Coated Steel", dimensions: "L 2010 × W 910 × H 430–700 mm", features: ["Five-function adjustment (Trendelenburg + back/knee/feet)", "Hydraulic lift", "Collapsible side rails", "IV pole included"] },
  MG1018: { material: "Epoxy Powder Coated Steel", dimensions: "L 1950 × W 970 × H 460 mm", features: ["Two-section back & knee adjustment", "Wood-style head/foot panels", "Collapsible stainless steel side rails"] },
  MG1019: { material: "Epoxy Powder Coated Steel", dimensions: "L 1950 × W 970 × H 460 mm", features: ["Head section adjustment", "Wood-style head/foot panels", "Collapsible stainless steel side rails"] },
  MG1020: { material: "Epoxy Powder Coated Steel", dimensions: "L 2010 × W 910 × H 430–700 mm", features: ["Three-section adjustment", "Wood-style head/foot panels", "Collapsible stainless steel side rails", "Height adjustable"] },
  MG1021: { material: "Epoxy Powder Coated Steel", dimensions: "L 2010 × W 910 × H 430–700 mm", features: ["Five-function adjustment", "Wood-style panels", "Collapsible stainless steel side rails", "IV pole included"] },
  MG1022: { material: "Epoxy Powder Coated Steel", dimensions: "L 2010 × W 910 × H 430–700 mm", features: ["Three-function electric adjustment", "Powered backrest & knee", "Mattress included", "Side rails"] },

  MG2010:   { material: "Epoxy Powder Coated Steel", dimensions: "L 1900 × W 620 × H 790 mm", features: ["Reclining backrest", "Adjustable leg supports", "Examination stirrups"] },
  MG2011:   { material: "Epoxy Powder Coated Steel", dimensions: "L 1950 × W 610 × H 950 mm", features: ["Tilt operation (Trendelenburg)", "Single-column base", "Padded surface"] },
  MG2012:   { material: "Epoxy Powder Coated Steel", dimensions: "L 1850 × W 560 × H 780 mm", features: ["Reclining backrest", "Padded examination surface", "Open frame"] },
  MG2013A:  { material: "Epoxy Powder Coated Steel", dimensions: "L 1890 × W 560 × H 840 mm", features: ["Reclining backrest", "Built-in storage cabinets", "Step stool included"] },
  MG2014:   { material: "Stainless Steel", dimensions: "L 1900 × W 620 × H 790 mm", features: ["Stainless steel frame", "Reclining backrest", "Adjustable leg supports", "Examination stirrups"] },
  MG2015:   { material: "Stainless Steel", dimensions: "L 1850 × W 560 × H 780 mm", features: ["Stainless steel frame", "Reclining backrest", "Padded surface"] },

  MG4010: { material: "Stainless Steel", dimensions: "L 1900 × W 660 × H 500–800 mm", features: ["Stainless steel frame", "Adjustable backrest", "Side rails", "Heavy-duty castors", "Height adjustable"] },
  MG4011: { material: "Epoxy Powder Coated Steel", dimensions: "L 1900 × W 660 × H 500–800 mm", features: ["Adjustable backrest", "Side rails", "Heavy-duty castors", "Height adjustable", "IV pole"] },
  MG4012: { material: "Stainless Steel", dimensions: "L 1980 × W 560 × H 790 mm", features: ["Stainless steel frame", "Padded surface", "Removable top for easy patient transfer", "IV pole"] },
  MG4013: { material: "Stainless Steel", dimensions: "L 1980 × W 560 × H 790 mm", features: ["Stainless steel frame", "Removable top for easy transfer", "Heavy-duty castors", "IV pole"] },
  MG4014: { material: "Stainless Steel", dimensions: "L 1980 × W 560 × H 790 mm", features: ["Stainless steel frame", "Stainless top surface", "Side rails", "Heavy-duty castors"] },
  MG4015: { material: "Stainless Steel", dimensions: "L 1980 × W 560 × H 790 mm", features: ["Stainless steel frame", "Open lower shelf", "Heavy-duty castors"] },
  MG4016: { material: "Epoxy Powder Coated Steel", dimensions: "L 1980 × W 560 × H 790 mm", features: ["Removable aluminium top for easy transfer", "Side rails", "Heavy-duty castors"] },
  MG4017: { material: "Epoxy Powder Coated Steel", dimensions: "L 1870 × W 600 × H 550–780 mm", features: ["Height adjustable", "Adjustable backrest", "Heavy-duty castors", "IV pole"] },
  MG4019: { material: "Stainless Steel", dimensions: "L 1870 × W 600 × H 550–780 mm", features: ["Stainless steel frame", "Hydraulic height adjustment", "Adjustable backrest", "Side rails"] },
  MG4021: { material: "Stainless Steel", dimensions: "L 1980 × W 560 × H 790 mm", features: ["Stainless steel frame", "Open frame design", "Removable top", "Heavy-duty castors"] },

  // Surgical & medical consumables (order-on-request range)
  IV01: { material: "Sterile, single-use", features: ["Sizes 14G–26G with universal colour coding", "Stabilising wings with one-way injection port", "Kink-resistant catheter with flashback chamber"] },
  CT01: { material: "100% Medical-grade Silicone", features: ["All-silicone build resists encrustation — suited to long-term catheterisation", "Symmetrical balloon for reliable anchoring", "Smooth rounded tip and drainage eyes for atraumatic insertion"] },
  CT02: { material: "Silicone-Coated Natural Latex", features: ["Silicone coating reduces friction for smoother insertion", "Colour-coded valve for size identification (14–26 Fr)", "Reliable balloon inflation for secure indwelling use"] },
  CT03: { material: "Kink-resistant Polyurethane", features: ["Triple-lumen 7Fr × 15cm for multi-line ICU therapy", "Seldinger insertion kit: J-tip guidewire, introducer needle & dilator", "Depth markings and soft tip for safe placement"] },
  AN01: { material: "Clear Medical-grade PVC", features: ["Cuffed oral/nasal design with Murphy eye", "High-volume low-pressure cuff protects the trachea", "Radiopaque line and depth markings with ISO 15 mm connector"] },
  AN02: { material: "Clear Medical-grade PVC", features: ["Robertshaw-style double lumen for one-lung ventilation in thoracic surgery", "Colour-coded tracheal and bronchial cuffs with pilot balloons", "Range of French sizes for adult airway anatomy"] },
  CV01: { material: "Implant-grade, Radiopaque", features: ["Supports mitral and tricuspid valve repair (annuloplasty)", "Restores the annulus to its natural shape and size", "Supplied sterile in a range of ring sizes"] },
  NS01: { material: "Implant-grade Silicone Housing", features: ["Flow-regulating valve keeps CSF drainage near physiological rates", "Reduces overdrainage risk versus fixed-pressure valves", "For hydrocephalus management — supplied sterile"] },
  RS01: { material: "Soft Medical-grade PVC", features: ["Soft curved prongs in adult and pediatric sizes", "Approx. 2 m kink-resistant supply tubing", "Universal connector fits oxygen concentrators and cylinders"] },
  RS02: { material: "Medical-grade PVC", features: ["Mask with medication chamber for aerosol therapy", "Adjustable elastic strap and nose clip for a secure fit", "Approx. 2 m oxygen tubing fits standard nebulizer compressors"] },
  DM08: { material: "Durable Nylon Cuff", dimensions: "Limb circumference 13.8–21.5 cm", features: ["Child-size cuff with clear range markings", "Double-tube bladder fits patient monitors and sphygmomanometers", "Latex-free option for sensitive skin"] }
};

// Catalog is quote-only by default; `price`/`wasPrice` (LKR) opt a product into a shown price.
// `folder` selects the image directory; `bases` is one stem for single-image products, or
// [primary, alt] for multi-angle products that should cross-fade on hover.
const products = [
  // ---- Mobility Aids (docs/images/new-cat) ----
  { sku: "WC01", title: "Adult Wheelchair", category: "mobility-aids", folder: "new-cat", bases: ["adult-wheel-chair"], price: 25000, priceValidUntil: "2027-01-31", isNew: true, features: ["Detachable footrest option available"] },
  { sku: "WC02", title: "Functional Wheelchair", category: "mobility-aids", folder: "new-cat", bases: ["functional-wheel-chair-1", "functional-wheel-chair-2"] },
  { sku: "WC03", title: "Fully Functional Wheelchair", category: "mobility-aids", folder: "new-cat", bases: ["fully-functional-wheel-chair-1", "fully-functional-wheel-chair-2"], price: 54500 },
  { sku: "WC04", title: "Commode Wheelchair", category: "mobility-aids", folder: "new-cat", bases: ["commode-wheelchair-angle-1", "commode-wheelchair-angle-2"], price: 40500 },

  { sku: "CO01", title: "Commode Chair", category: "mobility-aids", folder: "new-cat", bases: ["commode-chair"], price: 18000 },
  { sku: "CO02", title: "High Commode Chair", category: "mobility-aids", folder: "new-cat", bases: ["commode-chair-high"] },
  { sku: "CO03", title: "Commode Chair with Wheels", category: "mobility-aids", folder: "new-cat", bases: ["commode-chair-with-wheel"], price: 21250 },
  { sku: "CO04", title: "Padded Commode Chair with Wheels", category: "mobility-aids", folder: "new-cat", bases: ["commode-chair-padded-with-wheel"] },
  { sku: "CO05", title: "Toilet Chair", category: "mobility-aids", folder: "new-cat", bases: ["toilet-chair"] },
  { sku: "CO06", title: "Foldable Commode Chair", category: "mobility-aids", folder: "new-cat", bases: ["commode-chair-foldable"], price: 12850 },

  { sku: "CN01", title: "Walking Cane", category: "mobility-aids", folder: "new-cat", bases: ["walking-cane"] },
  { sku: "CN02", title: "Walking Cane (Curved Handle)", category: "mobility-aids", folder: "new-cat", bases: ["walking-cane-curved-handle"] },
  { sku: "CN03", title: "Walking Cane (Shaped Handle)", category: "mobility-aids", folder: "new-cat", bases: ["walking-cane-shaped-handle"] },
  { sku: "CN04", title: "Quad Cane", category: "mobility-aids", folder: "new-cat", bases: ["quad-cane"] },
  { sku: "CN05", title: "Tripod Cane", category: "mobility-aids", folder: "new-cat", bases: ["tripod-cane"] },

  { sku: "CR01", title: "Elbow Crutches", category: "mobility-aids", folder: "new-cat", bases: ["elbow-crutches"] },
  { sku: "CR02", title: "Under-arm Crutches", category: "mobility-aids", folder: "new-cat", bases: ["under-arm-crutches"] },

  { sku: "WF01", title: "Walking Frame", category: "mobility-aids", folder: "new-cat", bases: ["walking-frame"] },

  // ---- Diagnostics (docs/images/products) ----
  { sku: "DM01", title: "Norditalia BP-1000 Blood Pressure Monitor", category: "diagnostics", folder: "products", bases: ["IMG_2823 2"] },
  { sku: "DM02", title: "Berrcom Non-contact Infrared Thermometer", category: "diagnostics", folder: "products", bases: ["IMG_2829 2"] },
  { sku: "DM03", title: "3M Littmann Classic III Stethoscope", category: "diagnostics", folder: "products", bases: ["IMG_2834 2", "IMG_2836 2"] },
  { sku: "DM04", title: "Blood Glucose Meters (FreeStyle Optium, Accu-Chek Active, VivaChek Ino)", category: "diagnostics", folder: "products", bases: ["IMG_2844 2"] },
  { sku: "DM07", title: "Fingertip Pulse Oximeter (X1805)", category: "diagnostics", folder: "products", bases: ["IMG_2851 2"] },

  // ---- Orthopaedic Supports ----
  { sku: "SU01", title: "DYNA Clavicle Brace", category: "supports", folder: "products", bases: ["IMG_2830 2"] },
  { sku: "SU02", title: "DYNA Arm Sling", category: "supports", folder: "products", bases: ["IMG_2830 2"] },
  { sku: "SU03", title: "DYNA Soft Cervical Collar", category: "supports", folder: "products", bases: ["IMG_2830 2"] },
  { sku: "SU04", title: "I-M Breathable Lumbar Support (4 Stays)", category: "supports", folder: "products", bases: ["IMG_2838 2"] },

  // ---- Beds & Mattresses ----

  // ---- Adult Diapers (grouped under Home Care) ----
  { sku: "DI01", title: "Marvel Guard Adult Diapers (Medium, 10pcs)", category: "home-care", folder: "products", bases: ["IMG_2847 2"] },
  { sku: "DI02", title: "Easy Friends Adult Diapers (Medium, 10pcs)", category: "home-care", folder: "products", bases: ["IMG_2848 2"] },
  { sku: "DI03", title: "Safe Guard Premium Adult Diapers (M/L, 10pcs)", category: "home-care", folder: "products", bases: ["IMG_2849 2"] },

  // ---- Surgical Instruments ----
  { sku: "SG01", title: "Orthopaedic Implant Kit (Plates, Screws & Wires)", category: "surgical", folder: "products", bases: ["IMG_2818 2"] },
  { sku: "SG02", title: "Panther Hemorrhoidal Surgical Stapler (FCSSME33)", category: "surgical", folder: "products", bases: ["IMG_2857 2"] },
  { sku: "SG03", title: "Panther Linear Cutter Stapler (SSAB-80)", category: "surgical", folder: "products", bases: ["IMG_2859 2"] },
  { sku: "SG04", title: "Reloading Unit for Linear Cutter Stapler (SADB-80D)", category: "surgical", folder: "products", bases: ["IMG_2860 2"] },

  // ---- Surgical & Medical Consumables (order-on-request range) ----
  { sku: "IV01", title: "IV Cannula with Wings & Injection Port (14G–26G)", category: "surgical", folder: "painted-door", bases: ["iv-cannula"] },
  { sku: "CT01", title: "2-Way Foley Catheter — 100% Silicone", category: "surgical", folder: "painted-door", bases: ["foley-catheter-silicone"] },
  { sku: "CT02", title: "2-Way Foley Balloon Catheter — Silicone-Coated Latex", category: "surgical", folder: "painted-door", bases: ["foley-catheter-latex"] },
  { sku: "CT03", title: "Central Venous Catheter Kit — Triple Lumen (7Fr × 15cm)", category: "surgical", folder: "painted-door", bases: ["central-venous-catheter"] },
  { sku: "AN01", title: "Cuffed Endotracheal Tubes — Oral/Nasal", category: "surgical", folder: "painted-door", bases: ["endotracheal-tube"] },
  { sku: "AN02", title: "Double Lumen Endobronchial Tube", category: "surgical", folder: "painted-door", bases: ["endobronchial-tube-double-lumen"] },
  { sku: "CV01", title: "Annuloplasty Ring — Heart Valve Repair", category: "surgical", folder: "painted-door", bases: ["annuloplasty-ring"] },
  { sku: "NS01", title: "Flow Regulating CSF Shunt Valve", category: "surgical", folder: "painted-door", bases: ["flow-regulating-shunt"] },
  { sku: "SI01", title: "Artery Forceps, Curved 6\"", category: "surgical", folder: "new-cat", bases: ["artery-forceps-curved"], price: 1750 },
  { sku: "SI02", title: "Mosquito Forceps, Curved", category: "surgical", folder: "new-cat", bases: ["mosquito-forceps-curved"], price: 1500 },
  { sku: "SI03", title: "Mosquito Forceps, Straight", category: "surgical", folder: "new-cat", bases: ["mosquito-forceps-straight"], price: 1500 },
  { sku: "KT01", title: "Kidney Tray, Small", category: "surgical", folder: "new-cat", bases: ["kidney-trays"], price: 1800 },
  { sku: "KT02", title: "Kidney Tray, Medium", category: "surgical", folder: "new-cat", bases: ["kidney-trays"], price: 2850 },
  { sku: "KT03", title: "Kidney Tray, Large", category: "surgical", folder: "new-cat", bases: ["kidney-trays"], price: 3450 },
  { sku: "SI04", title: "Instrument Tray", category: "surgical", folder: "new-cat", bases: ["instrument-tray"], price: 6600 },
  { sku: "SI05", title: "BP Handle (Scalpel Handle)", category: "surgical", folder: "new-cat", bases: ["bp-handle"], price: 600 },
  { sku: "SI06", title: "Tissue Forceps 5\u00bd\"", category: "surgical", folder: "new-cat", bases: ["tissue-forceps"], price: 850 },
  { sku: "SI07", title: "Dressing Scissors 6\"", category: "surgical", folder: "new-cat", bases: ["dressing-scissors"], price: 1500 },
  { sku: "SI08", title: "Needle Holder 6\"", category: "surgical", folder: "new-cat", bases: ["needle-holder"], price: 1400 },
  { sku: "SI09", title: "Sponge Holder", category: "surgical", folder: "new-cat", bases: ["sponge-holder"], price: 3600 },
  { sku: "SI10", title: "Dressing Drum 5x7\"", category: "surgical", folder: "new-cat", bases: ["dressing-drum"], price: 9900 },
  { sku: "RS01", title: "Nasal Oxygen Cannula — Adult & Pediatric", category: "home-care", folder: "painted-door", bases: ["nasal-oxygen-cannula"] },
  { sku: "RS02", title: "Nebulizer Mask Kit with Chamber & Tubing", category: "home-care", folder: "painted-door", bases: ["nebulizer-mask"] },
  { sku: "DM08", title: "Pediatric BP Cuff (13.8–21.5 cm)", category: "diagnostics", folder: "painted-door", bases: ["bp-cuff-pediatric"] },

  // ---- Home Care ----
  { sku: "HC01", title: "Portable Phlegm Suction Unit (9E-A)", category: "home-care", folder: "products", bases: ["IMG_2832 2", "IMG_2833 2"] },
  { sku: "HC02", title: "Benice Facial Steamer (BNS-016)", category: "home-care", folder: "products", bases: ["IMG_2841 2", "IMG_2842 2"] },
  { sku: "HC03", title: "Beta Diabetic Footwear", category: "home-care", folder: "products", bases: ["IMG_2852 2"] },
  { sku: "HC04", title: "TexStretch Rehabilitation Bands & Accessories", category: "home-care", folder: "products", bases: ["IMG_2854 2"] },
  { sku: "BD03", title: "Best Care Anti-Bedsore Air Mattress with Pump", category: "home-care", folder: "new-cat", bases: ["air-mattress-best-care"], price: 11500, isNew: true },

  // ---- Hospital Furniture (MG range — beds, exam tables, trolleys) ----
  { sku: "MG1010", title: "Two Function Bed", category: "furniture", folder: "furniture", bases: ["mg-1010"] },
  { sku: "MG1011", title: "Head Adjustable Bed", category: "furniture", folder: "furniture", bases: ["mg-1011"] },
  { sku: "MG1012", title: "Head Adjustable Bed — Home Use", category: "furniture", folder: "furniture", bases: ["mg-1012"] },
  { sku: "MG1013", title: "Two Function Bed — Home Use", category: "furniture", folder: "furniture", bases: ["mg-1013"] },
  { sku: "MG1014", title: "Head Adjustable Bed (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-1014"] },
  { sku: "MG1015", title: "Patient Bed — Basic", category: "furniture", folder: "furniture", bases: ["mg-1015"] },
  { sku: "MG1016", title: "Three Function Bed — Manual", category: "furniture", folder: "furniture", bases: ["mg-1016"], price: 178000, priceValidUntil: "2027-01-31" },
  { sku: "MG1017", title: "Five Function Bed — Hydraulic", category: "furniture", folder: "furniture", bases: ["mg-1017"] },
  { sku: "MG1018", title: "Two Function Bed — Classic", category: "furniture", folder: "furniture", bases: ["mg-1018"] },
  { sku: "MG1019", title: "Head Adjustable Bed — Classic", category: "furniture", folder: "furniture", bases: ["mg-1019"] },
  { sku: "MG1020", title: "Three Function Bed — Classic", category: "furniture", folder: "furniture", bases: ["mg-1020"] },
  { sku: "MG1021", title: "Five Function Bed — Classic", category: "furniture", folder: "furniture", bases: ["mg-1021"] },
  { sku: "MG1022", title: "Three Function Bed — Electric", category: "furniture", folder: "furniture", bases: ["mg-1022"] },

  { sku: "MG2010", title: "Gynecological Bed", category: "furniture", folder: "furniture", bases: ["mg-2010"] },
  { sku: "MG2011", title: "Tilt Bed", category: "furniture", folder: "furniture", bases: ["mg-2011"] },
  { sku: "MG2012", title: "Examination Bed", category: "furniture", folder: "furniture", bases: ["mg-2012"] },
  { sku: "MG2013A", title: "Examination Bed with Cabinet", category: "furniture", folder: "furniture", bases: ["mg-2013-a"] },
  { sku: "MG2014", title: "Gynecological Bed (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-2014"] },
  { sku: "MG2015", title: "Examination Bed (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-2015"] },

  { sku: "MG4010", title: "Patient Transport Trolley (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-4010"] },
  { sku: "MG4011", title: "Patient Transport Trolley (Epoxy Steel)", category: "furniture", folder: "furniture", bases: ["mg-4011"] },
  { sku: "MG4012", title: "Patient Transfer Trolley (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-4012"] },
  { sku: "MG4013", title: "Stretcher Trolley", category: "furniture", folder: "furniture", bases: ["mg-4013"] },
  { sku: "MG4014", title: "Patient Trolley (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-4014"] },
  { sku: "MG4015", title: "Patient Trolley — Open Frame", category: "furniture", folder: "furniture", bases: ["mg-4015"] },
  { sku: "MG4016", title: "Patient Trolley (Epoxy Steel)", category: "furniture", folder: "furniture", bases: ["mg-4016"] },
  { sku: "MG4017", title: "Recovery Trolley (Epoxy Steel)", category: "furniture", folder: "furniture", bases: ["mg-4017"] },
  { sku: "MG4019", title: "Recovery Trolley (Stainless Steel)", category: "furniture", folder: "furniture", bases: ["mg-4019"] },
  { sku: "MG4021", title: "Patient Transfer Trolley — Open Frame", category: "furniture", folder: "furniture", bases: ["mg-4021"] }
].map(p => {
  // Folder routing: each folder has its own optimized/ subdir + fallback extension.
  const FOLDER_CONFIG = {
    "new-cat":      { dir: "images/new-cat/optimized",      ext: "png" }, // transparent product cutouts
    products:       { dir: "images/products/optimized",     ext: "jpg" }, // opaque product photos
    furniture:      { dir: "images/furniture/optimized",    ext: "png" }, // spec-sheet style w/ transparent border
    "painted-door": { dir: "images/painted-door/optimized", ext: "jpg" }  // branded white-bg consumable shots
  };
  const cfg = FOLDER_CONFIG[p.folder] || FOLDER_CONFIG.products;
  const categoryLabel = PRODUCT_CATEGORIES[p.category] || p.category;
  // encodeURI: some filenames contain spaces, which srcset would otherwise read as a descriptor.
  const images = p.bases.map((base, i) => ({
    src: encodeURI(`${cfg.dir}/${base}.${cfg.ext}`),
    webp: encodeURI(`${cfg.dir}/${base}.webp`),
    alt: `${p.title}${p.bases.length > 1 ? ` (view ${i + 1})` : ""} — ${categoryLabel} from Hettiarachchi Surgicals, Sri Lanka`
  }));
  const specs = FURNITURE_SPECS[p.sku] || {};
  const prefixKws = Object.entries(SKU_PREFIX_KEYWORDS)
    .filter(([prefix]) => p.sku.startsWith(prefix))
    .flatMap(([, kws]) => kws);
  const haystack = [
    p.title, p.sku, p.category, PRODUCT_CATEGORIES[p.category],
    specs.material, specs.dimensions,
    ...(specs.features || []),
    ...(CATEGORY_KEYWORDS[p.category] || []),
    ...prefixKws,
    ...(SKU_KEYWORDS[p.sku] || [])
  ].filter(Boolean).join(" ").toLowerCase();
  const keywords = [
    ...(CATEGORY_KEYWORDS[p.category] || []),
    ...prefixKws,
    ...(SKU_KEYWORDS[p.sku] || [])
  ].join(" ");
  return {
    id: p.sku,
    sku: p.sku,
    title: p.title,
    category: p.category,
    summary: PRODUCT_CATEGORIES[p.category] || p.category,
    images,
    image: images[0],
    material: specs.material || null,
    dimensions: specs.dimensions || null,
    features: specs.features || null,
    price: p.price || null,
    priceValidUntil: p.priceValidUntil || null,
    wasPrice: p.wasPrice || null,
    _haystack: haystack,
    _keywords: keywords
  };
});

// ---------- Fuzzy search ----------
// Shared across the header search panel and any other page that loads this file.
// Falls back to the old AND-of-substring match if Fuse.js failed to load (offline/CDN blocked).
const ProductSearch = (() => {
  let fuse = null;
  if (window.Fuse) {
    fuse = new Fuse(products, {
      includeScore: true,
      ignoreLocation: true,
      threshold: 0.34,
      minMatchCharLength: 2,
      keys: [
        { name: "title", weight: 0.4 },
        { name: "sku", weight: 0.3 },
        { name: "summary", weight: 0.15 },
        { name: "_keywords", weight: 0.15 }
      ]
    });
  }
  function search(query) {
    const q = String(query || "").trim();
    if (!q) return products.slice();
    // SKU prefix match short-circuits fuzzy scoring — "dm01" should mean the SKU, not a near-miss on BD01/DI01.
    const qUpper = q.toUpperCase().replace(/\s+/g, "");
    const skuMatches = products.filter(p => p.sku.startsWith(qUpper));
    if (skuMatches.length) return skuMatches;
    if (fuse) return fuse.search(q).map(r => r.item);
    // Fallback: whitespace-tokenized AND-of-substring match.
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    return products.filter(p => tokens.every(t => p._haystack.includes(t)));
  }
  return { search };
})();

const locationImages = [
  { base: "IMG_2799 2", alt: "Hettiarachchi Surgicals facility exterior in Galle" },
  { base: "IMG_2801 2", alt: "Our medical supply facility entrance" },
  { base: "IMG_2808 2", alt: "Hettiarachchi Surgicals location in Galle" },
  { base: "IMG_2810 2", alt: "Our surgical supplies facility" }
].map(({ base, alt }) => ({
  src: encodeURI(`images/location/optimized/${base}.jpg`),
  webp: encodeURI(`images/location/optimized/${base}.webp`),
  alt
}));


// ---------- Quote store ----------

const QuoteStore = {
  key: "surgicals-quote-v1",
  lines: [],
  listeners: new Set(),

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      const parsed = raw ? JSON.parse(raw) : [];
      // Re-derive every line from the trusted catalog: only known SKUs survive,
      // and title/image always come from our own data, never from storage.
      this.lines = (Array.isArray(parsed) ? parsed : [])
        .map(l => {
          const product = products.find(p => p.sku === (l && l.sku));
          if (!product) return null;
          const qty = Math.min(Math.max(parseInt(l.qty, 10) || 1, 1), 999);
          return { sku: product.sku, title: product.title, image: product.image, qty };
        })
        .filter(Boolean)
        .slice(0, 100);
    } catch (_) {
      this.lines = [];
    }
  },
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.lines)); } catch (_) { /* ignore */ }
    this.listeners.forEach(fn => fn(this.lines));
  },
  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.lines);
    return () => this.listeners.delete(fn);
  },
  add(product, qty = 1) {
    const existing = this.lines.find(l => l.sku === product.sku);
    if (existing) {
      existing.qty += qty;
    } else {
      this.lines.push({ sku: product.sku, title: product.title, image: product.image, qty });
    }
    this.save();
  },
  remove(sku) {
    this.lines = this.lines.filter(l => l.sku !== sku);
    this.save();
  },
  setQty(sku, qty) {
    const line = this.lines.find(l => l.sku === sku);
    if (!line) return;
    if (qty <= 0) return this.remove(sku);
    line.qty = qty;
    this.save();
  },
  totalUnits() { return this.lines.reduce((s, l) => s + l.qty, 0); },
  totalLines() { return this.lines.length; }
};

// ---------- Rendering ----------

// Mark freshly rendered cards for the shared scroll-reveal system (motion.js).
function revealCards(grid) {
  if (!grid || !window.SurgicalsMotion) return;
  Array.from(grid.children).forEach((card, i) => {
    if (!card.matches(".product-card")) return;
    card.setAttribute("data-reveal", "");
    card.style.setProperty("--reveal-delay", `${(i % 4) * 70}ms`);
    window.SurgicalsMotion.observe(card);
  });
}

function renderFeaturedGrid() {
  const grid = document.getElementById("featured-gallery");
  if (!grid) return;
  const featured = FEATURED_SKUS.map(sku => products.find(p => p.sku === sku)).filter(Boolean);
  const frag = document.createDocumentFragment();
  featured.forEach(p => {
    const card = document.createElement("article");
    card.className = "product-card";
    card.id = `product-${p.sku}`;
    card.innerHTML = renderCardInner(p);
    frag.appendChild(card);
  });
  grid.appendChild(frag);
  revealCards(grid);
}

function renderProductGrid(filter = "all") {
  const grid = document.getElementById("products-gallery");
  const count = document.getElementById("results-count");
  if (!grid) return;

  const list = filter === "all" ? products : products.filter(p => p.category === filter);
  grid.innerHTML = "";

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="no-results" style="grid-column: 1 / -1; text-align: center; padding: 48px 16px; color: var(--ink-500);">
        <p>No products match. Try a different filter or message us on WhatsApp.</p>
      </div>`;
    if (count) count.textContent = "0 products";
    return;
  }

  const frag = document.createDocumentFragment();
  list.forEach(p => {
    const card = document.createElement("article");
    card.className = "product-card";
    card.id = `product-${p.sku}`;
    card.innerHTML = renderCardInner(p);
    frag.appendChild(card);
  });
  grid.appendChild(frag);
  revealCards(grid);
  if (count) count.textContent = `${list.length} products`;
}

// Generated from tools/product-pages/pages.json.
const productPagePaths = {
  "WC01": "/adult-wheelchair-wc01.html",
  "WC02": "/functional-wheelchair-wc02.html",
  "WC03": "/fully-functional-wheelchair-wc03.html",
  "WC04": "/commode-wheelchair-wc04.html",
  "MG1010": "/two-function-hospital-bed-mg1010.html",
  "MG1011": "/head-adjustable-hospital-bed-mg1011.html",
  "MG1012": "/head-adjustable-home-care-bed-mg1012.html",
  "MG1013": "/two-function-home-care-bed-mg1013.html",
  "MG1014": "/stainless-steel-head-adjustable-bed-mg1014.html",
  "MG1015": "/basic-patient-bed-mg1015.html",
  "MG1016": "/three-function-manual-hospital-bed-mg1016.html",
  "MG1017": "/five-function-hydraulic-hospital-bed-mg1017.html",
  "MG1018": "/two-function-hospital-bed-classic-mg1018.html",
  "MG1019": "/head-adjustable-hospital-bed-classic-mg1019.html",
  "MG1020": "/three-function-hospital-bed-classic-mg1020.html",
  "MG1021": "/five-function-hospital-bed-classic-mg1021.html",
  "MG1022": "/three-function-electric-hospital-bed-mg1022.html",
  "CO01": "/commode-chair-co01.html",
  "CO02": "/high-commode-chair-co02.html",
  "CO03": "/commode-chair-with-wheels-co03.html",
  "CO04": "/padded-commode-chair-with-wheels-co04.html",
  "CO05": "/toilet-chair-co05.html",
  "CN01": "/walking-cane-cn01.html",
  "CN02": "/walking-cane-curved-handle-cn02.html",
  "CN03": "/walking-cane-shaped-handle-cn03.html",
  "CN04": "/quad-cane-cn04.html",
  "CN05": "/tripod-cane-cn05.html",
  "CR01": "/elbow-crutches-cr01.html",
  "CR02": "/under-arm-crutches-cr02.html",
  "WF01": "/walking-frame-wf01.html",
  "DM01": "/norditalia-bp-1000-blood-pressure-monitor-dm01.html",
  "DM02": "/berrcom-non-contact-infrared-thermometer-dm02.html",
  "DM03": "/3m-littmann-classic-iii-stethoscope-dm03.html",
  "DM04": "/blood-glucose-meters-freestyle-optium-accu-chek-active-vivachek-ino-dm04.html",
  "DM07": "/fingertip-pulse-oximeter-x1805-dm07.html",
  "DM08": "/pediatric-bp-cuff-13-8-21-5-cm-dm08.html",
  "SU01": "/dyna-clavicle-brace-su01.html",
  "SU02": "/dyna-arm-sling-su02.html",
  "SU03": "/dyna-soft-cervical-collar-su03.html",
  "SU04": "/i-m-breathable-lumbar-support-belt-su04.html",
  "DI01": "/marvel-guard-adult-diapers-medium-di01.html",
  "DI02": "/easy-friends-adult-diapers-medium-di02.html",
  "DI03": "/safe-guard-premium-adult-diapers-m-l-di03.html",
  "SG01": "/orthopaedic-implant-kit-plates-screws-wires-sg01.html",
  "SG02": "/panther-hemorrhoidal-stapler-fcssme33-sg02.html",
  "SG03": "/panther-linear-cutter-stapler-ssab-80-sg03.html",
  "SG04": "/linear-cutter-stapler-reload-sadb-80d-sg04.html",
  "IV01": "/iv-cannula-14g-to-26g-with-wings-and-port-iv01.html",
  "CT01": "/silicone-foley-catheter-2-way-ct01.html",
  "CT02": "/silicone-coated-latex-foley-catheter-2-way-ct02.html",
  "CT03": "/triple-lumen-central-venous-catheter-kit-7fr-ct03.html",
  "AN01": "/cuffed-endotracheal-tube-oral-nasal-an01.html",
  "AN02": "/double-lumen-endobronchial-tube-an02.html",
  "CV01": "/annuloplasty-ring-for-heart-valve-repair-cv01.html",
  "NS01": "/flow-regulating-csf-shunt-valve-ns01.html",
  "RS01": "/nasal-oxygen-cannula-adult-and-paediatric-rs01.html",
  "RS02": "/nebulizer-mask-kit-rs02.html",
  "HC01": "/portable-phlegm-suction-unit-9e-a-hc01.html",
  "HC02": "/benice-facial-steamer-bns-016-hc02.html",
  "HC03": "/beta-diabetic-footwear-hc03.html",
  "HC04": "/texstretch-resistance-bands-hc04.html",
  "BD03": "/best-care-air-mattress-bd03.html",
  "MG2010": "/gynecological-bed-mg2010.html",
  "MG2011": "/tilt-bed-mg2011.html",
  "MG2012": "/examination-bed-mg2012.html",
  "MG2013A": "/examination-bed-with-cabinet-mg2013a.html",
  "MG2014": "/gynecological-bed-stainless-steel-mg2014.html",
  "MG2015": "/examination-bed-stainless-steel-mg2015.html",
  "MG4010": "/patient-transport-trolley-stainless-steel-mg4010.html",
  "MG4011": "/patient-transport-trolley-epoxy-steel-mg4011.html",
  "MG4012": "/patient-transfer-trolley-stainless-steel-mg4012.html",
  "MG4013": "/stretcher-trolley-mg4013.html",
  "MG4014": "/patient-trolley-stainless-steel-mg4014.html",
  "MG4015": "/patient-trolley-open-frame-mg4015.html",
  "MG4016": "/patient-trolley-epoxy-steel-mg4016.html",
  "MG4017": "/recovery-trolley-epoxy-steel-mg4017.html",
  "MG4019": "/recovery-trolley-stainless-steel-mg4019.html",
  "MG4021": "/patient-transfer-trolley-open-frame-mg4021.html",
  "SI01": "/artery-forceps-curved-6-inch-si01.html",
  "SI02": "/mosquito-forceps-curved-si02.html",
  "SI03": "/mosquito-forceps-straight-si03.html",
  "KT01": "/kidney-tray-small-kt01.html",
  "KT02": "/kidney-tray-medium-kt02.html",
  "KT03": "/kidney-tray-large-kt03.html",
  "SI04": "/instrument-tray-si04.html",
  "SI05": "/bp-handle-scalpel-handle-si05.html",
  "SI06": "/tissue-forceps-5-5-inch-si06.html",
  "SI07": "/dressing-scissors-6-inch-si07.html",
  "SI08": "/needle-holder-6-inch-si08.html",
  "SI09": "/sponge-holder-si09.html",
  "SI10": "/dressing-drum-5x7-si10.html",
  "CO06": "/foldable-commode-chair-co06.html"
};
// End generated product page paths.

function renderCardInner(p) {
  const path = productPagePaths[p.sku];
  const title = escapeHtml(p.title);
  const imgs = p.images || [p.image];
  const multi = imgs.length > 1;
  const pictures = imgs.map((img, i) => `
    <picture class="product-card__img${i > 0 ? " product-card__img--alt" : ""}">
      ${img.webp ? `<source srcset="${img.webp}" type="image/webp">` : ""}
      <img src="${img.src}" alt="${img.alt}" loading="lazy">
    </picture>`).join("");
  return `
    <div class="product-card__media${multi ? " product-card__media--multi" : ""}">
      <span class="product-card__tag">${PRODUCT_CATEGORIES[p.category] || p.category}</span>
      ${p.isNew ? `<span class="product-card__new-badge">New</span>` : ""}
      ${pictures}
      ${multi ? `<span class="product-card__views" aria-label="${imgs.length} views available">${imgs.length} views</span>` : ""}
    </div>
    <div class="product-card__body">
      <h3 class="product-card__title">${path ? `<a href="${path}">${title}</a>` : title}</h3>
      <span class="product-card__sku">Code ${p.sku}</span>
      ${p.price ? `
      <span class="product-card__price">
        ${p.wasPrice ? `<span class="product-card__price-was">Rs. ${p.wasPrice.toLocaleString("en-LK")}</span>` : ""}
        <span class="product-card__price-now">Rs. ${p.price.toLocaleString("en-LK")}</span>
        ${p.wasPrice ? `<span class="product-card__price-badge">Save Rs. ${(p.wasPrice - p.price).toLocaleString("en-LK")}</span>` : ""}
      </span>` : ""}
      ${p.material ? `<span class="product-card__material">${p.material}</span>` : ""}
      ${p.dimensions ? `<span class="product-card__dim">${p.dimensions}</span>` : ""}
      ${p.features?.length ? `<ul class="product-card__features">${p.features.slice(0, 3).map(f => `<li>${f}</li>`).join("")}</ul>` : ""}
      <span class="product-card__status"><span class="dot"></span>${p.price ? "Available to quote" : "Price on request"}</span>
    </div>
    <div class="product-card__actions${p.price ? "" : " product-card__actions--ask"}">
      <button type="button" class="btn ${p.price ? "btn--primary" : "btn--ghost"} btn--sm" data-add-sku="${p.sku}"><span class="btn-label">Add to quote</span><span class="btn-label--short">Add</span></button>
      <button type="button" class="btn ${p.price ? "btn--ghost" : "btn--whatsapp"} btn--sm" data-ask-sku="${p.sku}" aria-label="${p.price ? "Ask" : "Ask for the price of"} ${p.title} on WhatsApp">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374A9.86 9.86 0 0 1 2.166 11.89c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884"/></svg>
        ${p.price ? `<span class="btn-label">Ask</span>` : `<span class="btn-label">Ask for price</span><span class="btn-label--short">Price</span>`}
      </button>
      <button type="button" class="product-card__share" data-share-sku="${p.sku}" aria-label="Copy link to ${p.title}" title="Copy shareable link">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
      </button>
    </div>`;
}

function renderLocationGallery() {
  const gallery = document.getElementById("location-gallery");
  if (!gallery) return;
  gallery.innerHTML = "";
  locationImages.forEach(img => {
    const item = document.createElement("div");
    item.className = "gallery-item";
    item.innerHTML = `
      <picture>
        <source srcset="${img.webp}" type="image/webp">
        <img src="${img.src}" alt="${img.alt}" loading="lazy">
      </picture>`;
    gallery.appendChild(item);
  });
}

function renderQuoteDrawer(lines) {
  const body = document.getElementById("quote-drawer-body");
  const summary = document.getElementById("quote-drawer-summary");
  const badge = document.getElementById("quote-badge");
  const toggle = document.getElementById("quote-toggle");

  const units = QuoteStore.totalUnits();
  const lineCount = QuoteStore.totalLines();

  if (badge) badge.textContent = units;
  if (toggle) toggle.setAttribute("data-count", String(units));
  if (summary) summary.textContent = lineCount === 0 ? "0 items" : `${lineCount} product${lineCount > 1 ? "s" : ""} · ${units} unit${units > 1 ? "s" : ""}`;

  if (!body) return;
  if (lines.length === 0) {
    body.innerHTML = `<p class="quote-drawer__empty">Your quote is empty. Add products or a solution bundle to get started.</p>`;
    return;
  }

  body.innerHTML = "";
  lines.forEach(line => {
    const el = document.createElement("div");
    el.className = "quote-line";
    el.innerHTML = `
      <div class="quote-line__thumb">
        <picture>
          ${line.image?.webp ? `<source srcset="${line.image.webp}" type="image/webp">` : ""}
          <img src="${line.image?.src || ""}" alt="">
        </picture>
      </div>
      <div class="quote-line__info">
        <div class="quote-line__title">${escapeHtml(line.title)}</div>
        <div class="quote-line__sku">Code ${escapeHtml(line.sku)}</div>
        <div class="quote-line__controls">
          <div class="qty-stepper" role="group" aria-label="Quantity for ${escapeHtml(line.title)}">
            <button type="button" data-dec="${line.sku}" aria-label="Decrease">−</button>
            <span>${line.qty}</span>
            <button type="button" data-inc="${line.sku}" aria-label="Increase">+</button>
          </div>
          <button type="button" class="quote-line__remove" data-remove="${line.sku}">Remove</button>
        </div>
      </div>`;
    body.appendChild(el);
  });
}

// ---------- Quote drawer behavior ----------

const Drawer = {
  el: null,
  sheet() { return window.SurgicalsUI?.sheet("quote-drawer"); },
  init() {
    this.el = document.getElementById("quote-drawer");

    // Delegate qty / remove inside drawer
    this.el?.addEventListener("click", (e) => {
      const inc = e.target.closest("[data-inc]");
      const dec = e.target.closest("[data-dec]");
      const rem = e.target.closest("[data-remove]");
      if (inc) {
        const sku = inc.dataset.inc;
        const line = QuoteStore.lines.find(l => l.sku === sku);
        QuoteStore.setQty(sku, (line?.qty || 0) + 1);
      } else if (dec) {
        const sku = dec.dataset.dec;
        const line = QuoteStore.lines.find(l => l.sku === sku);
        QuoteStore.setQty(sku, (line?.qty || 0) - 1);
      } else if (rem) {
        QuoteStore.remove(rem.dataset.remove);
      }
    });

    // Checkout → auto-fill quote form
    document.getElementById("quote-drawer-checkout")?.addEventListener("click", (e) => {
      e.preventDefault();
      this.close();
      prefillQuoteForm();
    });
    document.getElementById("quote-drawer-whatsapp")?.addEventListener("click", () => {
      openWhatsAppWithQuote("", WHATSAPP_COLOMBO);
    });
  },
  isOpen() { return !!this.sheet()?.isOpen; },
  open() { this.sheet()?.open(document.getElementById("quote-toggle")); },
  close() { this.sheet()?.close({ restoreFocus: false }); }
};

// ---------- WhatsApp deep-link builder ----------

function productDeepLink(sku) {
  const { origin, pathname } = window.location;
  if (productPagePaths[sku]) return `${origin}${productPagePaths[sku]}`;
  return `${origin}${pathname}?product=${sku}#product-${sku}`;
}

function buildWhatsAppQuoteMessage() {
  const lines = QuoteStore.lines;
  if (lines.length === 0) {
    return `Hi, I'd like a quote from surgicals.lk. ${window.location.origin}`;
  }
  const body = lines.map(l => `• ${l.title} (Code ${l.sku}) × ${l.qty}\n  ${productDeepLink(l.sku)}`).join("\n");
  return `Hi Hettiarachchi Surgicals, I'd like a quote for:\n${body}\n\nSent from ${window.location.origin}`;
}

function openWhatsAppWithQuote(extraMessage, number = WHATSAPP_NUMBER) {
  const msg = extraMessage ? `${buildWhatsAppQuoteMessage()}\n\n${extraMessage}` : buildWhatsAppQuoteMessage();
  const url = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener");
}

function buildAskWhatsAppMessage(product, qty = 1) {
  const lines = [`Hi, I'd like info on ${product.title} (Code ${product.sku}). Qty: ${qty}.`];
  if (product.dimensions) lines.push(`Dimensions: ${product.dimensions}`);
  if (product.material) lines.push(`Material: ${product.material}`);
  lines.push(productDeepLink(product.sku));
  return `https://wa.me/${WHATSAPP_COLOMBO}?text=${encodeURIComponent(lines.join("\n"))}`;
}

// ---------- Toast ----------

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("is-visible");
    setTimeout(() => { toast.hidden = true; }, 200);
  }, 2400);
}

// ---------- Deep link to a product ----------

function focusProductFromUrl() {
  const params = new URLSearchParams(window.location.search);
  let sku = params.get("product");
  if (!sku && window.location.hash.startsWith("#product-")) {
    sku = window.location.hash.slice("#product-".length);
  }
  if (sku) focusProduct(sku);
}

// Scroll the catalog card for a SKU into view and highlight it.
function focusProduct(sku) {
  const product = products.find(p => p.sku.toLowerCase() === String(sku).toLowerCase());
  if (!product) return false;

  // If the current filter or search hides this product, reset to "all" so it renders.
  const card = document.querySelector(`#products-gallery #product-${product.sku}`);
  if (!card) {
    const headerSearch = document.getElementById("product-search");
    if (headerSearch) headerSearch.value = "";
    const allChip = document.querySelector('.toolbar__chips .chip[data-category="all"]');
    if (allChip?.classList.contains("chip--active")) renderProductGrid("all");
    else allChip?.click();
  }
  setTimeout(() => {
    const el = document.querySelector(`#products-gallery #product-${product.sku}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("product-card--highlight");
    setTimeout(() => el.classList.remove("product-card--highlight"), 2600);
  }, card ? 0 : 220);
  return true;
}

// ---------- Header / nav ----------

function initHeader() {
  // Search panel
  const searchToggle = document.getElementById("search-toggle");
  const searchPanel = document.getElementById("search-panel");
  const searchClose = document.getElementById("search-close");
  const searchInput = document.getElementById("product-search");
  const openSearch = () => {
    searchPanel?.removeAttribute("hidden");
    searchToggle?.setAttribute("aria-expanded", "true");
    searchInput?.focus({ preventScroll: true });
  };
  const closeSearch = () => {
    searchPanel?.setAttribute("hidden", "");
    searchToggle?.setAttribute("aria-expanded", "false");
    searchToggle?.focus({ preventScroll: true });
  };
  searchToggle?.addEventListener("click", () => {
    if (searchPanel?.hasAttribute("hidden")) openSearch(); else closeSearch();
  });
  searchClose?.addEventListener("click", closeSearch);
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
      e.preventDefault();
      openSearch();
    }
    if (e.key === "Escape" && searchPanel && !searchPanel.hasAttribute("hidden")) closeSearch();
  });

  let searchWasActive = false;
  searchInput?.addEventListener("input", (e) => {
    const raw = e.target.value;
    const q = raw.trim();

    // Empty query: restore whatever chip filter the user had active
    if (!q) {
      searchWasActive = false;
      const activeChip = document.querySelector(".toolbar__chips .chip--active");
      renderProductGrid(activeChip?.dataset.category || "all");
      return;
    }

    // First keystroke of a new search: jump to the catalog so filtered results are visible.
    if (!searchWasActive) {
      searchWasActive = true;
      document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    let list = ProductSearch.search(q);
    const activeChip = document.querySelector(".toolbar__chips .chip--active");
    const activeCategory = activeChip?.dataset.category;
    if (activeCategory && activeCategory !== "all") {
      list = list.filter(p => p.category === activeCategory);
    }

    const grid = document.getElementById("products-gallery");
    const count = document.getElementById("results-count");
    if (!grid) return;
    grid.innerHTML = "";
    if (list.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px 16px;color:var(--ink-500);"><p>No products match "${escapeHtml(raw)}". <a href="https://wa.me/${WHATSAPP_COLOMBO}" target="_blank" rel="noopener">Ask us on WhatsApp →</a></p></div>`;
      if (count) count.textContent = "0 products";
      return;
    }
    list.forEach(p => grid.insertAdjacentHTML("beforeend", renderCardHtml(p)));
    if (count) count.textContent = `${list.length} matching`;
  });
}

function renderCardHtml(p) {
  return `<article class="product-card" id="product-${p.sku}">${renderCardInner(p)}</article>`;
}

// ---------- Hero search ----------
// The visitor's actual task — find a product, then quote it — works inside the hero.
// Without JS the form submits /?q=…, which applySearchFromUrl() renders in the catalog.

function initHeroSearch() {
  const form = document.getElementById("hero-search");
  const input = document.getElementById("hero-q");
  const panel = document.getElementById("hero-results");
  const list = document.getElementById("hero-results-list");
  const allBtn = document.getElementById("hero-results-all");
  const waLink = document.getElementById("hero-results-wa");
  if (!form || !input || !panel || !list) return;

  const MAX = 6;
  let results = [];
  let active = -1;

  const waHref = (q) => `https://wa.me/${WHATSAPP_COLOMBO}?text=${encodeURIComponent(
    q ? `Hi, do you have ${q}? I found surgicals.lk and would like a quote.` : "Hi, I'd like a quote from surgicals.lk."
  )}`;

  function open() {
    if (!panel.hidden) return;
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  function close() {
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }
  function setActive(i) {
    const items = list.querySelectorAll(".hero-result");
    items.forEach((el, n) => el.setAttribute("aria-selected", n === i ? "true" : "false"));
    active = i;
    if (i >= 0 && items[i]) {
      input.setAttribute("aria-activedescendant", items[i].id);
      items[i].scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function render() {
    const raw = input.value;
    const q = raw.trim();
    if (!q) { close(); return; }
    const all = ProductSearch.search(q);
    results = all.slice(0, MAX);
    waLink.href = waHref(q);
    allBtn.hidden = all.length <= MAX;
    allBtn.textContent = `See all ${all.length} results in the catalog`;

    if (!results.length) {
      list.innerHTML = `<li class="hero-results__empty" role="presentation">No catalog match for “${escapeHtml(q)}”. We source many items on request — send it to us and we'll quote it.</li>`;
    } else {
      list.innerHTML = results.map((p, i) => `
        <li class="hero-result" id="hero-result-${i}" role="option" aria-selected="false" data-sku="${p.sku}">
          <a class="hero-result__link" href="/?product=${p.sku}#product-${p.sku}" tabindex="-1">
            <span class="hero-result__thumb">
              <picture>
                ${p.image.webp ? `<source srcset="${p.image.webp}" type="image/webp">` : ""}
                <img src="${p.image.src}" alt="" loading="lazy" width="48" height="48">
              </picture>
            </span>
            <span class="hero-result__text">
              <span class="hero-result__title">${escapeHtml(p.title)}</span>
              <span class="hero-result__meta"><span class="hero-result__cat">${escapeHtml(p.summary)} · </span><span class="hero-result__sku">${p.sku}</span>${p.price ? ` · <strong>Rs.&nbsp;${p.price.toLocaleString("en-LK")}</strong>` : ""}</span>
            </span>
          </a>
          <button type="button" class="hero-result__add" data-add-sku="${p.sku}" tabindex="-1" aria-label="Add ${escapeHtml(p.title)} to quote">Add</button>
        </li>`).join("");
    }
    open();
    setActive(-1);
  }

  // Hand the query to the full catalog grid (same path as the header search and /?q=).
  function showInCatalog() {
    const q = input.value.trim();
    const headerSearch = document.getElementById("product-search");
    close();
    if (!headerSearch) return;
    headerSearch.value = q;
    headerSearch.dispatchEvent(new Event("input", { bubbles: true }));
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function choose(i) {
    const p = results[i];
    if (!p) return;
    close();
    focusProduct(p.sku);
  }

  input.addEventListener("input", render);
  input.addEventListener("focus", () => {
    if (input.value.trim()) render();
    // On phones the keyboard takes the lower half: lift the field so results stay visible.
    if (window.matchMedia("(max-width: 760px)").matches) {
      setTimeout(() => form.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
  });
  input.addEventListener("keydown", (e) => {
    const count = results.length;
    if (e.key === "ArrowDown" && count) {
      e.preventDefault();
      if (panel.hidden) render();
      setActive(active + 1 >= count ? 0 : active + 1);
    } else if (e.key === "ArrowUp" && count) {
      e.preventDefault();
      setActive(active <= 0 ? count - 1 : active - 1);
    } else if (e.key === "Escape" && !panel.hidden) {
      // First Escape closes the results; a second one clears the field (native behaviour).
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(active);
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    showInCatalog();
  });

  list.addEventListener("click", (e) => {
    if (e.target.closest("[data-add-sku]")) {
      // The global add-to-quote handler takes it from here; keep the results open.
      input.focus({ preventScroll: true });
      return;
    }
    const row = e.target.closest(".hero-result");
    if (!row) return;
    e.preventDefault();
    choose(Number(row.id.replace("hero-result-", "")));
  });
  list.addEventListener("mousemove", (e) => {
    const row = e.target.closest(".hero-result");
    if (row) setActive(Number(row.id.replace("hero-result-", "")));
  });

  document.addEventListener("pointerdown", (e) => {
    if (!panel.hidden && !form.contains(e.target)) close();
  });

  // Shortcut chips run the search in place; their hrefs remain crawlable fallbacks.
  document.querySelectorAll("[data-hero-query]").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      input.value = link.dataset.heroQuery;
      input.focus({ preventScroll: true });
      render();
    });
  });

  // The price tag on the hero stage jumps to its real catalog card.
  document.querySelectorAll("[data-focus-sku]").forEach(link => {
    link.addEventListener("click", (e) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      focusProduct(link.dataset.focusSku);
    });
  });
}

// ---------- Filters ----------

function initFilters() {
  const chips = document.querySelectorAll(".toolbar__chips .chip");
  const grid = document.getElementById("products-gallery");
  chips.forEach(chip => {
    chip.addEventListener("click", () => {
      chips.forEach(c => { c.classList.remove("chip--active"); c.setAttribute("aria-selected", "false"); });
      chip.classList.add("chip--active");
      chip.setAttribute("aria-selected", "true");

      // If a search is active, re-trigger it so the new chip composes with the query
      // instead of being overridden by the plain category render.
      const searchInput = document.getElementById("product-search");
      const apply = () => {
        if (searchInput && searchInput.value.trim()) {
          searchInput.dispatchEvent(new Event("input", { bubbles: true }));
        } else {
          renderProductGrid(chip.dataset.category);
        }
      };
      // Soft crossfade between filter states
      if (grid && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        grid.classList.add("is-swapping");
        setTimeout(() => {
          apply();
          grid.classList.remove("is-swapping");
        }, 180);
      } else {
        apply();
      }
    });
  });
}

// ---------- Product interactions ----------

function initProductGridInteractions() {
  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add-sku]");
    const ask = e.target.closest("[data-ask-sku]");
    const share = e.target.closest("[data-share-sku]");

    if (share) {
      const sku = share.dataset.shareSku;
      const url = productDeepLink(sku);
      const copy = async () => {
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
          else {
            const ta = document.createElement("textarea");
            ta.value = url; ta.style.position = "fixed"; ta.style.opacity = "0";
            document.body.appendChild(ta); ta.select();
            document.execCommand("copy"); document.body.removeChild(ta);
          }
          showToast("Product link copied to clipboard");
        } catch (_) {
          window.prompt("Copy this product link:", url);
        }
      };
      copy();
      return;
    }

    if (add) {
      const p = products.find(p => p.sku === add.dataset.addSku);
      if (p) {
        QuoteStore.add(p, 1);
        showToast(`Added ${p.title} to your quote`);
        const badge = document.getElementById("quote-toggle");
        badge?.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 220 });
      }
    } else if (ask) {
      const p = products.find(p => p.sku === ask.dataset.askSku);
      if (p) window.open(buildAskWhatsAppMessage(p), "_blank", "noopener");
    }
  });
}

// ---------- Quote form ----------

function prefillQuoteForm() {
  const form = document.getElementById("quote-form");
  if (!form) return;
  const textarea = form.querySelector("textarea[name='notes']");
  if (textarea && QuoteStore.lines.length > 0) {
    const summary = QuoteStore.lines.map(l => `- ${l.title} (Code ${l.sku}) × ${l.qty}`).join("\n");
    textarea.value = `From my quote cart:\n${summary}\n\nNotes: `;
  }
  document.getElementById("quote")?.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => textarea?.focus(), 400);
}

function initQuoteForm() {
  const form = document.getElementById("quote-form");
  if (!form) return;

  const buildLeadMsg = () => {
    const data = Object.fromEntries(new FormData(form));
    const lead = [
      data.name && `Name: ${data.name}`,
      data.phone && `Phone: ${data.phone}`,
      data.persona && `Buyer: ${data.persona}`
    ].filter(Boolean).join("\n");
    const notes = (data.notes || "").trim();
    return [lead, notes].filter(Boolean).join("\n\n");
  };

  document.getElementById("quote-whatsapp-galle")?.addEventListener("click", () => {
    openWhatsAppWithQuote(buildLeadMsg(), WHATSAPP_NUMBER);
  });
  document.getElementById("quote-whatsapp-colombo")?.addEventListener("click", () => {
    openWhatsAppWithQuote(buildLeadMsg(), WHATSAPP_COLOMBO);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!data.name || !data.phone || !data.notes) {
      showToast("Please fill your name, phone and what you need.");
      return;
    }
    // Static-site fallback: no backend — hand off to WhatsApp so the team actually gets the message.
    const lead = [`Name: ${data.name}`, `Phone: ${data.phone}`, `Buyer: ${data.persona}`].join("\n");
    openWhatsAppWithQuote([lead, data.notes].join("\n\n"));
    showToast("Opening WhatsApp to send your quote…");
  });

}

// ---------- Init ----------

document.addEventListener("DOMContentLoaded", () => {
  QuoteStore.load();
  renderFeaturedGrid();
  renderProductGrid("all");
  renderLocationGallery();

  initHeader();
  initFilters();
  initProductGridInteractions();
  Drawer.init();
  initQuoteForm();
  initHeroSlideshow();
  initHeroSearch();

  QuoteStore.subscribe(renderQuoteDrawer);

  focusProductFromUrl();
  applySearchFromUrl();
  injectProductStructuredData();
});

// ---------- SEO: structured data + URL-driven search ----------

function injectProductStructuredData() {
  const origin = window.location.origin && window.location.origin.startsWith("http")
    ? window.location.origin
    : "https://surgicals.lk";

  const catalogUrl = p => origin + (productPagePaths[p.sku] || `/?product=${p.sku}`);

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Hettiarachchi Surgicals — Product Catalog",
    "numberOfItems": products.length,
    "itemListElement": products.map((p, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "url": catalogUrl(p),
      "name": p.title
    }))
  };

  // Only priced products get Product + Offer markup: Google treats an Offer
  // without a price as invalid. Unpriced items stay in the ItemList above.
  const productSchemas = products.filter(p => p.price).map(p => {
    const description = [p.material, p.dimensions, ...(p.features || [])].filter(Boolean).join(" · ") || `${p.title} — available from Hettiarachchi Surgicals.`;
    return {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": p.title,
      "sku": p.sku,
      "image": `${origin}/${p.image.src}`,
      "description": description,
      "category": p.summary,
      "url": catalogUrl(p),
      "offers": {
        "@type": "Offer",
        "url": catalogUrl(p),
        "priceCurrency": "LKR",
        "price": String(p.price),
        "seller": { "@id": `${origin}/#business` }
      }
    };
  });

  const inject = obj => {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  };

  inject(itemList);
  productSchemas.forEach(inject);
}

// If a visitor lands on /?q=foo (e.g. from Google's SearchAction), pre-fill the search box.
function applySearchFromUrl() {
  const q = new URLSearchParams(window.location.search).get("q");
  if (!q) return;
  const input = document.getElementById("product-search");
  if (!input) return;
  input.value = q;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  const heroInput = document.getElementById("hero-q");
  if (heroInput) heroInput.value = q;
  else document.getElementById("search-panel")?.removeAttribute("hidden");
  document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Hero slideshow ----------
// A paging carousel that tracks the finger 1:1, projects flick momentum to choose the
// next page, hands release velocity to a spring, and rubber-bands past the first/last slide.

function initHeroSlideshow() {
  const visual = document.getElementById("hero-slideshow");
  const track = document.getElementById("hero-slides");
  if (!visual || !track) return;

  const slides = Array.from(track.querySelectorAll(".hero__slide"));
  const dotsEl = document.getElementById("hero-dots");
  const prevBtn = document.getElementById("hero-prev");
  const nextBtn = document.getElementById("hero-next");
  if (slides.length <= 1) {
    visual.querySelector(".hero__controls")?.setAttribute("hidden", "");
    return;
  }

  const UI = window.SurgicalsUI;
  const reduced = () => !UI || UI.reducedMotion.matches;
  const INTERVAL = 6000;
  let current = 0;
  let x = 0;              // presentation value: track offset in px
  let anim = null;
  let timer = null;
  let drag = null;
  let suppressClick = false;
  const tracker = UI ? new UI.VelocityTracker() : null;

  const width = () => visual.querySelector(".hero__viewport").clientWidth || 1;
  const render = (value) => {
    x = value;
    track.style.transform = `translate3d(${value.toFixed(2)}px,0,0)`;
  };

  slides.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "hero__slide-dot" + (i === 0 ? " hero__slide-dot--active" : "");
    dot.setAttribute("aria-label", `Show slide ${i + 1}`);
    if (i === 0) dot.setAttribute("aria-current", "true");
    dot.addEventListener("click", () => { goTo(i); restartAuto(); });
    dotsEl?.appendChild(dot);
  });

  function setActive(index) {
    current = index;
    slides.forEach((slide, i) => {
      const on = i === index;
      slide.classList.toggle("hero__slide--active", on);
      slide.setAttribute("aria-hidden", on ? "false" : "true");
      slide.querySelectorAll("a").forEach(a => a.setAttribute("tabindex", on ? "0" : "-1"));
    });
    Array.from(dotsEl?.children || []).forEach((dot, i) => {
      dot.classList.toggle("hero__slide-dot--active", i === index);
      if (i === index) dot.setAttribute("aria-current", "true"); else dot.removeAttribute("aria-current");
    });
    // Slide videos (the season's greeting card) play only while their slide shows,
    // and never when the visitor asked for reduced motion.
    slides.forEach((slide, i) => {
      slide.querySelectorAll("video").forEach(v => {
        if (i === index && !reduced()) v.play().catch(() => {});
        else v.pause();
      });
    });
    // Lazy slides next to the visible one should be ready before they're swiped in.
    [index - 1, index + 1].forEach(i => {
      const img = slides[i]?.querySelector("img[loading='lazy']");
      if (img) img.loading = "eager";
    });
    track.dataset.active = String(index);
  }

  function goTo(index, velocity = 0, momentum = false) {
    const target = Math.max(0, Math.min(slides.length - 1, index));
    setActive(target);
    anim?.stop();
    const to = -target * width();
    if (reduced()) { anim = null; render(to); return; }
    anim = UI.spring({
      from: x, to, velocity,
      damping: momentum ? 0.85 : 1,
      response: 0.42,
      precision: 0.25,
      onUpdate: render,
      onComplete: () => { anim = null; }
    });
  }

  function restartAuto() {
    stopAuto();
    if (reduced()) return;
    timer = setInterval(() => goTo(current + 1 >= slides.length ? 0 : current + 1), INTERVAL);
  }
  function stopAuto() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  prevBtn?.addEventListener("click", () => { goTo(current - 1); restartAuto(); });
  nextBtn?.addEventListener("click", () => { goTo(current + 1); restartAuto(); });

  // --- Swipe ---
  const viewport = visual.querySelector(".hero__viewport");
  viewport.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const midFlight = !!anim;
    anim?.stop();
    anim = null;
    stopAuto();
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, start: x, active: midFlight, decided: midFlight };
    tracker?.reset();
    tracker?.push(e.clientX, e.timeStamp);
    if (midFlight) viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.decided) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      drag.decided = true;
      drag.active = Math.abs(dx) > Math.abs(dy);
      if (!drag.active) { drag = null; restartAuto(); return; }
      drag.x0 = e.clientX; // begin tracking at the threshold so nothing jumps
      viewport.setPointerCapture(e.pointerId);
      visual.classList.add("is-dragging");
      return;
    }
    if (!drag.active) return;
    const min = -(slides.length - 1) * width();
    let next = drag.start + (e.clientX - drag.x0);
    if (next > 0) next = UI.rubberband(next, width());
    else if (next < min) next = min - UI.rubberband(min - next, width());
    render(next);
    tracker?.push(e.clientX, e.timeStamp);
  });
  const release = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasActive = drag.active;
    drag = null;
    visual.classList.remove("is-dragging");
    if (!wasActive) { restartAuto(); return; }
    suppressClick = !cancelled;
    setTimeout(() => { suppressClick = false; }, 0);
    const velocity = cancelled || !tracker ? 0 : tracker.velocity();
    const w = width();
    const projected = x + (UI ? UI.project(velocity) : 0);
    // Page at most one slide per flick, chosen from where the gesture is heading.
    let target = Math.round(-projected / w);
    target = Math.max(current - 1, Math.min(current + 1, target));
    goTo(target, velocity, Math.abs(velocity) > 300);
    restartAuto();
  };
  viewport.addEventListener("pointerup", (e) => release(e, false));
  viewport.addEventListener("pointercancel", (e) => release(e, true));
  viewport.addEventListener("click", (e) => {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
  }, true);
  // Links and images in slides must not start a native drag that would cancel the swipe.
  viewport.querySelectorAll("a, img").forEach(el => el.setAttribute("draggable", "false"));
  viewport.addEventListener("dragstart", (e) => e.preventDefault());

  // Pause while the visitor is engaged with it; only run while it's on screen.
  visual.addEventListener("mouseenter", stopAuto);
  visual.addEventListener("mouseleave", restartAuto);
  visual.addEventListener("focusin", stopAuto);
  visual.addEventListener("focusout", restartAuto);
  visual.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { goTo(current - 1); restartAuto(); }
    if (e.key === "ArrowRight") { goTo(current + 1); restartAuto(); }
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) restartAuto(); else stopAuto(); });
    }).observe(visual);
  }
  window.addEventListener("resize", () => { anim?.stop(); anim = null; render(-current * width()); }, { passive: true });

  setActive(0);
  render(0);
  restartAuto();
}
