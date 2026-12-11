"""Dataset parsers for Bangladesh Hospitals CSV, Food Recipes CSV, and 25 Bangladeshi Local Maternal Foods."""

from __future__ import annotations

import ast
import csv
import json
import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

HOSPITALS_CSV_NAME = "Hospitals count in Bangladesh - Districtwise Divisionwise Upazilawise.csv"
RECIPES_CSV_REL = Path("archive (6)") / "RAW_recipes.csv"
RECIPES_CACHE_NAME = "recipes_filtered.json"

# 25 evidence-backed Bangladeshi local foods tailored for pregnancy (anemia, hypertension, gestational nutrition)
BANGLADESHI_MATERNAL_FOODS: List[Dict[str, Any]] = [
    {
        "id": "bd_food_01",
        "name_bn": "কচু শাক",
        "name_en": "Taro Leaves (Kochu Shak)",
        "category": "leafy_green",
        "key_nutrients": ["Iron", "Folate", "Vitamin A", "Fiber"],
        "tags": ["anemia", "iron_rich", "low_sodium", "budget_friendly"],
        "portion_bn": "১ কাপ সেদ্ধ / হালকা ভাজি (কম লবণ)",
        "benefit_bn": "হিমোগ্লোবিন বাড়াতে এবং রক্তস্বল্পতা কমাতে অত্যন্ত কার্যকর।",
    },
    {
        "id": "bd_food_02",
        "name_bn": "লাল শাক",
        "name_en": "Red Amaranth (Lal Shak)",
        "category": "leafy_green",
        "key_nutrients": ["Iron", "Calcium", "Vitamin C"],
        "tags": ["anemia", "iron_rich", "low_sodium", "normal"],
        "portion_bn": "১ কাপ হালকা তেল ও রসুনে রান্না",
        "benefit_bn": "আয়রন ও ক্যালসিয়াম সমৃদ্ধ, গর্ভবতী মায়ের রক্তস্বল্পতা প্রতিরোধে সাহায্য করে।",
    },
    {
        "id": "bd_food_03",
        "name_bn": "পালং শাক",
        "name_en": "Spinach (Palong Shak)",
        "category": "leafy_green",
        "key_nutrients": ["Folate", "Iron", "Potassium", "Magnesium"],
        "tags": ["anemia", "folate", "hypertension", "low_sodium"],
        "portion_bn": "১ বাটি কম তেলে রান্না",
        "benefit_bn": "ফোলেট শিশুর মস্তিষ্কের গঠনে সহায়তা করে এবং পটাশিয়াম রক্তচাপ নিয়ন্ত্রণে সাহায্য করে।",
    },
    {
        "id": "bd_food_04",
        "name_bn": "সজনে পাতা ও সজনে ডাঁটা",
        "name_en": "Drumstick Leaves & Pods (Sojne)",
        "category": "vegetable",
        "key_nutrients": ["Iron", "Calcium", "Potassium", "Vitamin C"],
        "tags": ["anemia", "hypertension", "low_sodium", "high_protein"],
        "portion_bn": "১ বাটি ঝোল বা ডাল-সজনে",
        "benefit_bn": "প্রাকৃতিক আয়রন ও ক্যালসিয়ামের ভান্ডার; উচ্চ রক্তচাপ নিয়ন্ত্রণেও সহায়ক।",
    },
    {
        "id": "bd_food_05",
        "name_bn": "মলা মাছ",
        "name_en": "Mola Carplet Small Fish",
        "category": "fish",
        "key_nutrients": ["Vitamin A", "Calcium", "Protein", "Omega-3", "Iron"],
        "tags": ["anemia", "high_protein", "low_sodium", "normal"],
        "portion_bn": "১ বাটি ঝোল (কাঁটাসহ চিবিয়ে খেলে ক্যালসিয়াম পাওয়া যায়)",
        "benefit_bn": "চোখ ও হাড়ের গঠনের জন্য প্রয়োজনীয় ভিটামিন এ ও ক্যালসিয়ামে ভরপুর।",
    },
    {
        "id": "bd_food_06",
        "name_bn": "ঢেলা মাছ",
        "name_en": "Dhela Small Fish",
        "category": "fish",
        "key_nutrients": ["Calcium", "Zinc", "Protein", "Iron"],
        "tags": ["anemia", "high_protein", "normal"],
        "portion_bn": "৭৫-১০০ গ্রাম ঝোল বা চচ্চড়ি",
        "benefit_bn": "মায়ের প্রোটিন ও শিশুর হাড় গঠনের জন্য উৎকৃষ্ট ছোট মাছ।",
    },
    {
        "id": "bd_food_07",
        "name_bn": "মসুর ডাল",
        "name_en": "Red Lentils (Moshur Dal)",
        "category": "pulse",
        "key_nutrients": ["Plant Protein", "Folate", "Iron", "Fiber"],
        "tags": ["high_protein", "anemia", "low_sodium", "normal"],
        "portion_bn": "১-২ বাটি ঘন ডাল (ভাত বা রুটির সাথে)",
        "benefit_bn": "প্রতিদিনের উদ্ভিজ্জ প্রোটিন ও ফোলেটের সহজলভ্য উৎস।",
    },
    {
        "id": "bd_food_08",
        "name_bn": "সেদ্ধ ডিম",
        "name_en": "Boiled Egg",
        "category": "protein",
        "key_nutrients": ["Complete Protein", "Choline", "Vitamin B12", "Iron"],
        "tags": ["high_protein", "low_sodium", "normal", "anemia"],
        "portion_bn": "প্রতিদিন ১-২টি পুরো সেদ্ধ ডিম",
        "benefit_bn": "কোলিন ও প্রোটিন গর্ভস্থ শিশুর মস্তিষ্ক ও টিস্যু গঠনে অপরিহার্য।",
    },
    {
        "id": "bd_food_09",
        "name_bn": "মুরগি বা গরুর কলিজা (সপ্তাহে ১-২ বার)",
        "name_en": "Liver (Limited Weekly Portion)",
        "category": "meat",
        "key_nutrients": ["Heme Iron", "Vitamin B12", "Protein"],
        "tags": ["anemia", "high_protein"],
        "portion_bn": "সপ্তাহে ১-২ দিন ৫০ গ্রাম (ভালোভাবে রান্না করা)",
        "benefit_bn": "দ্রুত হিমোগ্লোবিন বাড়াতে সাহায্য করে; তবে অতিরিক্ত নয়।",
    },
    {
        "id": "bd_food_10",
        "name_bn": "ছোলা সেদ্ধ ও বাদাম",
        "name_en": "Boiled Chickpeas & Peanuts",
        "category": "snack",
        "key_nutrients": ["Protein", "Iron", "Healthy Fat", "Fiber"],
        "tags": ["high_protein", "low_sodium", "anemia", "normal"],
        "portion_bn": "বিকেলে ১/২ কাপ সেদ্ধ ছোলা ও এক মুঠো চিনাবাদাম",
        "benefit_bn": "সন্ধ্যার পুষ্টিকর নাশতা হিসেবে শক্তি ও প্রোটিন জোগায়।",
    },
    {
        "id": "bd_food_11",
        "name_bn": "টক দই / দুধ",
        "name_en": "Low-Salt Yogurt / Milk",
        "category": "dairy",
        "key_nutrients": ["Calcium", "Potassium", "Protein", "Probiotics"],
        "tags": ["hypertension", "high_protein", "low_sodium", "normal"],
        "portion_bn": "১ গ্লাস দুধ বা ১ বাটি টক দই",
        "benefit_bn": "ক্যালসিয়াম রক্তচাপ নিয়ন্ত্রণে রাখে ও গ্যাস্ট্রিক কমাতে সাহায্য করে।",
    },
    {
        "id": "bd_food_12",
        "name_bn": "পাকা কলা (সবরি/সাগর)",
        "name_en": "Ripe Banana",
        "category": "fruit",
        "key_nutrients": ["Potassium", "Vitamin B6", "Fiber"],
        "tags": ["hypertension", "low_sodium", "normal"],
        "portion_bn": "প্রতিদিন ১-২টি পাকা কলা",
        "benefit_bn": "পটাশিয়াম উচ্চ রক্তচাপ কমাতে ও পায়ের টান ধরা রোধে সাহায্য করে।",
    },
    {
        "id": "bd_food_13",
        "name_bn": "লেবু ও ভিটামিন-সি যুক্ত ফল",
        "name_en": "Lemon & Citrus",
        "category": "fruit",
        "key_nutrients": ["Vitamin C", "Antioxidants"],
        "tags": ["anemia", "hypertension", "low_sodium", "normal"],
        "portion_bn": "খাবারের সাথে ১ টুকরো কাগজি লেবু",
        "benefit_bn": "শাক-সবজি ও ডাল থেকে শরীরে আয়রন শোষণের ক্ষমতা বাড়ায়।",
    },
    {
        "id": "bd_food_14",
        "name_bn": "আমলকি / পেয়ারা",
        "name_en": "Amla / Guava",
        "category": "fruit",
        "key_nutrients": ["Vitamin C", "Fiber", "Folate"],
        "tags": ["anemia", "hypertension", "low_sodium", "normal"],
        "portion_bn": "১টি মাঝারি পেয়ারা বা ১-২টি আমলকি",
        "benefit_bn": "ভিটামিন সি ও ফাইবার রোগ প্রতিরোধ ক্ষমতা এবং আয়রন শোষণ বাড়ায়।",
    },
    {
        "id": "bd_food_15",
        "name_bn": "মিষ্টি কুমড়া",
        "name_en": "Sweet Pumpkin (Misti Kumra)",
        "category": "vegetable",
        "key_nutrients": ["Beta-Carotene", "Potassium", "Fiber"],
        "tags": ["hypertension", "low_sodium", "normal"],
        "portion_bn": "১ বাটি হালকা মসলায় রান্না",
        "benefit_bn": "হজমে সহজ এবং ভিটামিন এ ও পটাশিয়াম সমৃদ্ধ।",
    },
    {
        "id": "bd_food_16",
        "name_bn": "কাঁচা পেঁপে",
        "name_en": "Cooked Green Papaya Vegetable",
        "category": "vegetable",
        "key_nutrients": ["Fiber", "Potassium", "Vitamin C"],
        "tags": ["hypertension", "low_sodium", "normal"],
        "portion_bn": "১ বাটি রান্না করা পেঁপের তরকারি (সব সময় পুরো রান্না করা খাবেন)",
        "benefit_bn": "কোষ্ঠকাঠিন্য কমায় ও হজমে সহায়তা করে (ভালোভাবে রান্না করা নিরাপদ)।",
    },
    {
        "id": "bd_food_17",
        "name_bn": "ডাবের পানি",
        "name_en": "Green Coconut Water",
        "category": "hydration",
        "key_nutrients": ["Potassium", "Electrolytes"],
        "tags": ["hypertension", "low_sodium", "normal"],
        "portion_bn": "১ গ্লাস (২০০-২৫০ মিলি) প্রাকৃতিক ডাবের পানি",
        "benefit_bn": "শরীর হাইড্রেটেড রাখে ও উচ্চ রক্তচাপ নিয়ন্ত্রণে সহায়ক ইলেকট্রোলাইট দেয়।",
    },
    {
        "id": "bd_food_18",
        "name_bn": "রুই বা কাতলা মাছ",
        "name_en": "Rohu / Katla Fish",
        "category": "fish",
        "key_nutrients": ["Protein", "Vitamin D", "Phosphorus"],
        "tags": ["high_protein", "low_sodium", "normal"],
        "portion_bn": "১ টুকরো কম তেলে ও কম লবণে রান্না",
        "benefit_bn": "মাংসপেশি ও গর্ভস্থ শিশুর বৃদ্ধির জন্য সহজপাচ্য প্রাণিজ প্রোটিন।",
    },
    {
        "id": "bd_food_19",
        "name_bn": "দেশি মুরগির পাতলা ঝোল",
        "name_en": "Lean Chicken Curry",
        "category": "meat",
        "key_nutrients": ["Protein", "Zinc", "Vitamin B6"],
        "tags": ["high_protein", "low_sodium", "normal"],
        "portion_bn": "২-৩ টুকরো চর্বিহীন মুরগি ও সবজি",
        "benefit_bn": "মায়ের শারীরিক দুর্বলতা কাটাতে ও প্রোটিনের চাহিদা পূরণে কার্যকর।",
    },
    {
        "id": "bd_food_20",
        "name_bn": "তিলের ভর্তা বা তিসি (পরিমিত)",
        "name_en": "Sesame / Flaxseed",
        "category": "seed",
        "key_nutrients": ["Calcium", "Iron", "Healthy Fat"],
        "tags": ["anemia", "low_sodium", "normal"],
        "portion_bn": "১ চা চামচ খাবারের সাথে",
        "benefit_bn": "ক্যালসিয়াম ও আয়রনের ঘন উৎস।",
    },
    {
        "id": "bd_food_21",
        "name_bn": "খেজুর",
        "name_en": "Dates (Khejur)",
        "category": "fruit",
        "key_nutrients": ["Iron", "Potassium", "Natural Energy", "Fiber"],
        "tags": ["anemia", "hypertension", "low_sodium"],
        "portion_bn": "প্রতিদিন ২-৩টি খেজুর (ডায়াবেটিস না থাকলে)",
        "benefit_bn": "রক্তস্বল্পতা কমায় ও তাৎক্ষণিক শক্তি জোগায়।",
    },
    {
        "id": "bd_food_22",
        "name_bn": "ঢেঁড়স ও ঝিঙ্গা",
        "name_en": "Okra & Ridge Gourd",
        "category": "vegetable",
        "key_nutrients": ["Folate", "Fiber", "Water"],
        "tags": ["hypertension", "low_sodium", "normal"],
        "portion_bn": "১ বাটি হালকা রান্না",
        "benefit_bn": "উচ্চ রক্তচাপ ও কোষ্ঠকাঠিন্যে নিরাপদ, কম ক্যালোরির সবজি।",
    },
    {
        "id": "bd_food_23",
        "name_bn": "লাল আটার রুটি / লাল চাল",
        "name_en": "Whole Wheat Roti / Brown Rice",
        "category": "grain",
        "key_nutrients": ["Complex Carbs", "Fiber", "B Vitamins"],
        "tags": ["hypertension", "low_sodium", "normal"],
        "portion_bn": "২টি রুটি বা ১ কাপ লাল চালের ভাত",
        "benefit_bn": "রক্তের শর্করা ও ওজন নিয়ন্ত্রণে রাখতে সাহায্য করে।",
    },
    {
        "id": "bd_food_24",
        "name_bn": "কাঁচকলা ভর্তা / ঝোল",
        "name_en": "Green Plantain (Kachkola)",
        "category": "vegetable",
        "key_nutrients": ["Iron", "Potassium", "Fiber"],
        "tags": ["anemia", "hypertension", "low_sodium", "normal"],
        "portion_bn": "১ বাটি মাছ বা ডালের সাথে রান্না",
        "benefit_bn": "পটাশিয়াম ও আয়রন সমৃদ্ধ; পেটের পীড়া কমাতেও ভালো।",
    },
    {
        "id": "bd_food_25",
        "name_bn": "কলমি শাক",
        "name_en": "Water Spinach (Kolmi Shak)",
        "category": "leafy_green",
        "key_nutrients": ["Iron", "Vitamin A", "Fiber"],
        "tags": ["anemia", "low_sodium", "normal"],
        "portion_bn": "১ কাপ রসুন দিয়ে হালকা ভাজি (কম লবণ)",
        "benefit_bn": "সহজলভ্য ও সাশ্রয়ী আয়রনসমৃদ্ধ দেশি শাক।",
    },
]


@dataclass
class HospitalRecord:
    sl_no: str
    organization_name: str
    division: str
    district: str
    upazila: str
    beds: int

    def to_sos_dict(self, *, distance_km: float = 3.2, emergency_phone: str = "16263") -> Dict[str, Any]:
        is_emonc = "medical college" in self.organization_name.lower() or "district" in self.organization_name.lower() or self.beds >= 50
        return {
            "name": self.organization_name,
            "division": self.division,
            "district": self.district,
            "upazila": self.upazila,
            "beds": self.beds,
            "distance_km": distance_km,
            "emergency_phone": emergency_phone,
            "emonc_ready": is_emonc,
        }


class BangladeshHospitalsService:
    """Parses `data/Hospitals count in Bangladesh - Districtwise Divisionwise Upazilawise.csv`."""

    def __init__(self, csv_path: Optional[Path] = None) -> None:
        self.csv_path = Path(csv_path) if csv_path else (Path(settings.DATA_DIR) / HOSPITALS_CSV_NAME)
        self.hospitals: List[HospitalRecord] = []
        self._loaded = False

    def load(self) -> None:
        if self._loaded:
            return
        records: List[HospitalRecord] = []
        if self.csv_path.exists():
            with self.csv_path.open("r", encoding="utf-8-sig", errors="replace") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    org = (row.get("Organization Name") or "").strip()
                    if not org:
                        continue
                    beds_raw = (row.get("No. of Bed") or "0").strip()
                    try:
                        beds = int(float(beds_raw))
                    except ValueError:
                        beds = 0
                    records.append(
                        HospitalRecord(
                            sl_no=(row.get("Sl. No.") or "").strip(),
                            organization_name=org,
                            division=(row.get("Division") or "").strip(),
                            district=(row.get("District") or "").strip(),
                            upazila=(row.get("Upazila") or "").strip(),
                            beds=beds,
                        )
                    )
        else:
            logger.warning("Bangladesh hospitals CSV not found at %s; using Savar defaults.", self.csv_path)
            records = [
                HospitalRecord("1", "Savar Upazila Health Complex, Dhaka", "Dhaka", "Dhaka", "Savar", 50),
                HospitalRecord("2", "Aminbazar 20 bed Hospital", "Dhaka", "Dhaka", "Savar", 20),
            ]
        self.hospitals = records
        self._loaded = True
        logger.info("Loaded %d hospitals from Bangladesh Hospitals CSV", len(self.hospitals))

    def get_savar_and_nearby_hospitals(self, limit: int = 5) -> List[Dict[str, Any]]:
        self.load()
        savar = [h for h in self.hospitals if h.upazila.lower() == "savar"]
        savar_sorted = sorted(savar, key=lambda h: h.beds, reverse=True)
        dhaka_other = [
            h
            for h in self.hospitals
            if h.district.lower() == "dhaka" and h.upazila.lower() != "savar" and h.beds >= 50
        ]
        dhaka_sorted = sorted(dhaka_other, key=lambda h: h.beds, reverse=True)

        results: List[Dict[str, Any]] = []
        for idx, h in enumerate(savar_sorted):
            dist = round(1.8 + idx * 4.4, 1)
            results.append(h.to_sos_dict(distance_km=dist, emergency_phone="16263"))
        for idx, h in enumerate(dhaka_sorted):
            if len(results) >= limit:
                break
            dist = round(14.5 + idx * 3.8, 1)
            results.append(h.to_sos_dict(distance_km=dist, emergency_phone="16263"))
        return results[:limit]

    def get_savar_analytics_summary(self) -> Dict[str, Any]:
        self.load()
        savar = [h for h in self.hospitals if h.upazila.lower() == "savar"]
        dhaka = [h for h in self.hospitals if h.district.lower() == "dhaka"]
        total_beds_savar = sum(h.beds for h in savar)
        total_beds_dhaka = sum(h.beds for h in dhaka)
        return {
            "total_hospitals_bangladesh": len(self.hospitals),
            "dhaka_district_hospitals": len(dhaka),
            "dhaka_district_total_beds": total_beds_dhaka,
            "savar_upazila_hospitals": len(savar),
            "savar_upazila_total_beds": total_beds_savar,
            "savar_facilities": [
                {
                    "name": h.organization_name,
                    "upazila": h.upazila,
                    "district": h.district,
                    "beds": h.beds,
                }
                for h in sorted(savar, key=lambda x: x.beds, reverse=True)
            ],
        }


def _safe_parse_list(val: str) -> List[Any]:
    if not val:
        return []
    try:
        parsed = ast.literal_eval(val)
        return parsed if isinstance(parsed, list) else []
    except (ValueError, SyntaxError):
        return []


def _classify_recipe_profile(nutrition: List[float], tags: List[str], name: str) -> Optional[Dict[str, Any]]:
    """Keep pregnancy-friendly low-sodium / high-protein / iron-rich recipes."""
    if len(nutrition) < 7:
        return None
    calories, _fat, _sugar, sodium_pdv, protein_pdv, _sat_fat, _carbs = [float(x) for x in nutrition[:7]]
    tags_lower = " ".join(str(t).lower() for t in tags)
    if any(bad in tags_lower or bad in name.lower() for bad in ("alcohol", "cocktail", "wine", "beer", "liqueur")):
        return None

    low_sodium = sodium_pdv <= 10.0
    high_protein = protein_pdv >= 20.0
    if not (low_sodium or high_protein):
        return None
    if calories < 80 or calories > 900:
        return None

    return {
        "calories": round(calories, 1),
        "sodium_pdv": round(sodium_pdv, 1),
        "protein_pdv": round(protein_pdv, 1),
        "low_sodium": low_sodium,
        "high_protein": high_protein,
    }


class MaternalNutritionDataService:
    """Combines 25 Bangladeshi local foods + curated recipes parsed from `data/archive (6)/RAW_recipes.csv`."""

    def __init__(self, recipes_csv: Optional[Path] = None, cache_path: Optional[Path] = None) -> None:
        self.recipes_csv = Path(recipes_csv) if recipes_csv else (Path(settings.DATA_DIR) / RECIPES_CSV_REL)
        self.cache_path = Path(cache_path) if cache_path else (Path(settings.ML_ARTIFACTS_DIR) / RECIPES_CACHE_NAME)
        self.recipes: List[Dict[str, Any]] = []
        self._loaded = False

    def load(self, max_cached_recipes: int = 300) -> None:
        if self._loaded:
            return
        if self.cache_path.exists():
            try:
                self.recipes = json.loads(self.cache_path.read_text(encoding="utf-8"))
                self._loaded = True
                logger.info("Loaded %d curated maternal recipes from cache", len(self.recipes))
                return
            except Exception as exc:
                logger.warning("Failed reading recipe cache (%s); rebuilding.", exc)

        collected: List[Dict[str, Any]] = []
        if self.recipes_csv.exists():
            with self.recipes_csv.open("r", encoding="utf-8", errors="replace") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    name = (row.get("name") or "").strip().title()
                    if not name:
                        continue
                    nutrition = _safe_parse_list(row.get("nutrition") or "")
                    tags = _safe_parse_list(row.get("tags") or "")
                    profile = _classify_recipe_profile(nutrition, tags, name)
                    if not profile:
                        continue
                    ingredients = _safe_parse_list(row.get("ingredients") or "")
                    if not ingredients or len(ingredients) > 10:
                        continue
                    minutes_raw = row.get("minutes") or "30"
                    try:
                        minutes = int(float(minutes_raw))
                    except ValueError:
                        minutes = 30
                    if minutes <= 0 or minutes > 90:
                        continue
                    collected.append(
                        {
                            "id": row.get("id"),
                            "name": name,
                            "minutes": minutes,
                            "ingredients": [str(i) for i in ingredients[:8]],
                            "calories": profile["calories"],
                            "sodium_pdv": profile["sodium_pdv"],
                            "protein_pdv": profile["protein_pdv"],
                            "low_sodium": profile["low_sodium"],
                            "high_protein": profile["high_protein"],
                        }
                    )
                    if len(collected) >= max_cached_recipes:
                        break
        else:
            logger.warning("RAW_recipes.csv not found at %s", self.recipes_csv)

        self.recipes = collected
        if self.recipes:
            self.cache_path.parent.mkdir(parents=True, exist_ok=True)
            self.cache_path.write_text(json.dumps(self.recipes, ensure_ascii=False, indent=2), encoding="utf-8")
        self._loaded = True
        logger.info("Parsed and cached %d curated recipes from RAW_recipes.csv", len(self.recipes))

    def get_bangladeshi_foods(self, *, high_bp: bool = False, anemia: bool = False, limit: int = 25) -> List[Dict[str, Any]]:
        foods = BANGLADESHI_MATERNAL_FOODS
        if high_bp and anemia:
            ranked = [f for f in foods if "low_sodium" in f["tags"] or "anemia" in f["tags"]]
        elif high_bp:
            ranked = [f for f in foods if "hypertension" in f["tags"] or "low_sodium" in f["tags"]]
        elif anemia:
            ranked = [f for f in foods if "anemia" in f["tags"] or "iron_rich" in f["tags"]]
        else:
            ranked = list(foods)
        return ranked[:limit]

    def get_recommended_recipes(self, *, high_bp: bool = False, anemia: bool = False, limit: int = 5) -> List[Dict[str, Any]]:
        self.load()
        candidates = self.recipes
        if high_bp:
            filtered = [r for r in candidates if r.get("low_sodium")]
        elif anemia:
            filtered = [r for r in candidates if r.get("high_protein")]
        else:
            filtered = candidates
        if not filtered:
            filtered = candidates
        return filtered[:limit]


@lru_cache(maxsize=1)
def get_hospitals_service() -> BangladeshHospitalsService:
    svc = BangladeshHospitalsService()
    svc.load()
    return svc


@lru_cache(maxsize=1)
def get_nutrition_service() -> MaternalNutritionDataService:
    svc = MaternalNutritionDataService()
    svc.load()
    return svc
