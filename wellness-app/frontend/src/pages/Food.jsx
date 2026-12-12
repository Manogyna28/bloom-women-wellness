
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sunrise,
  Sun,
  Cookie,
  UtensilsCrossed,
  Plus,
  Minus,
  X,
  Search,
  Droplet,
  AlertTriangle,
  Check,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { foods, foodById, categories, dietAllowed } from "../data/foods.js";

import {
  MEAL_TYPES,
  getAccount,
  getProfile,
  getMeals,
  getAllMeals,
  addMealEntry,
  addCustomMealEntry,
  removeMealEntry,
  setMealSkipped,
  todayKey,
  getRecentFoodIds,
  getToken,
} from "../lib/storage.js";

import { getMealsApi, saveMealsApi } from "../lib/api";

/* ---------- helpers ---------- */

const mealMeta = [
  {
    id: "breakfast",
    label: "Breakfast",
    icon: Sunrise,
    tint: "bg-amber-100 text-amber-500",
  },
  {
    id: "lunch",
    label: "Lunch",
    icon: Sun,
    tint: "bg-orange-100 text-orange-500",
  },
  {
    id: "snacks",
    label: "Snacks",
    icon: Cookie,
    tint: "bg-pink-100 text-pink-500",
  },
  {
    id: "dinner",
    label: "Dinner",
    icon: UtensilsCrossed,
    tint: "bg-indigo-100 text-indigo-500",
  },
];

const zero = {
  protein: 0,
  carbs: 0,
  fat: 0,
  iron: 0,
};

const nutrientsOf = (entry) => {
  const f = entry.foodId ? foodById[entry.foodId] : null;

  if (!f) return zero;

  const s = entry.servings;

  return {
    protein: f.protein * s,
    carbs: f.carbs * s,
    fat: f.fat * s,
    iron: f.iron * s,
  };
};

const sumNutrients = (list) =>
  list.reduce(
    (a, n) => ({
      protein: a.protein + n.protein,
      carbs: a.carbs + n.carbs,
      fat: a.fat + n.fat,
      iron: a.iron + n.iron,
    }),
    zero
  );

const round1 = (n) => Math.round(n * 10) / 10;

const emptyDay = () => ({
  breakfast: [],
  lunch: [],
  snacks: [],
  dinner: [],
  skipped: {},
});

const normalizeDay = (data) => {
  const base = emptyDay();

  if (!data) return base;

  return {
    ...base,
    ...data,
    breakfast: Array.isArray(data.breakfast) ? data.breakfast : [],
    lunch: Array.isArray(data.lunch) ? data.lunch : [],
    snacks: Array.isArray(data.snacks) ? data.snacks : [],
    dinner: Array.isArray(data.dinner) ? data.dinner : [],
    skipped: data.skipped || {},
  };
};

const formatDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

/* ---------- Add food modal ---------- */

function AddFoodModal({ meal, profile, onAdd, onAddCustom, onClose })  {
  const allergies = profile.allergies || [];

  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState(null);
  const [servings, setServings] = useState(1);
  const [customMode, setCustomMode] = useState(false);
const [customName, setCustomName] = useState("");

  const hasDietFilter =
    profile.diet && profile.diet !== "non-vegetarian";

  const visible = (f) =>
    showAll || dietAllowed(profile.diet, f.diet);

  const recent = useMemo(
    () =>
      getRecentFoodIds(8)
        .map((id) => foodById[id])
        .filter((f) => f && visible(f)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showAll]
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    return foods.filter(
      (f) =>
        visible(f) &&
        (cat === "All" || f.category === cat) &&
        (!q ||
          f.name.toLowerCase().includes(q) ||
          f.alt.toLowerCase().includes(q))
    );

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, cat, showAll]);

  const pick = (f) => {
    setSelected(f);
    setServings(1);
  };

  const allergyHits = selected
    ? selected.allergens.filter((a) => allergies.includes(a))
    : [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 md:items-center md:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: "spring", damping: 26, stiffness: 260 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:rounded-3xl"
      >
        <div className="flex items-center justify-between px-6 pt-6">
          <h2 className="text-xl font-bold text-slate-800">
            Add to {meal.label.toLowerCase()}
          </h2>

          <button
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full bg-slate-50 text-slate-400 hover:text-slate-600"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
<div className="px-6 pt-3">
  <button
    type="button"
    onClick={() => {
      setCustomMode(!customMode);
      setSelected(null);
    }}
    className="text-sm font-semibold text-lav-600 hover:underline"
  >
    {customMode ? "← Search available foods" : "+ Can't find your food? Type it here"}
  </button>

  {customMode && (
    <div className="mt-3 space-y-3 rounded-2xl bg-lav-50 p-4">
      <input
        type="text"
        value={customName}
        onChange={(e) => setCustomName(e.target.value)}
        placeholder="Enter food name (e.g. Homemade upma)"
        maxLength={80}
        className="w-full rounded-xl border border-lav-200 bg-white px-4 py-3 text-sm outline-none focus:border-lav-400"
      />

      <p className="text-xs text-slate-500">
        Nutrition details will not be calculated for manually entered foods.
      </p>
      <button
  type="button"
  disabled={!customName.trim()}
  onClick={() => onAddCustom(customName.trim())}
  className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
>
  <Check size={18} />
  Add custom food
</button>
    </div>
  )}
</div>
        <div className="px-6 pt-4">
          <label className="flex items-center gap-3 rounded-2xl border border-lav-100 bg-lav-50/50 px-4 py-3 focus-within:border-lav-400 focus-within:ring-4 focus-within:ring-lav-100">
            <Search size={18} className="text-lav-400" />

            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search idli, dal, roti, chaas..."
              className="w-full bg-transparent outline-none placeholder:text-slate-300"
            />
          </label>

          <div className="no-scrollbar -mx-6 mt-3 flex gap-2 overflow-x-auto px-6 pb-1">
            {["All", ...categories].map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  cat === c
                    ? "bg-lav-500 text-white"
                    : "bg-slate-50 text-slate-500 hover:bg-lav-50"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {hasDietFilter && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="mt-2 text-xs font-medium text-lav-500 hover:underline"
            >
              {showAll
                ? "Show only foods that match my diet"
                : "Show all foods"}
            </button>
          )}
        </div>

        <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto px-6 pb-4">
          {!query && cat === "All" && recent.length > 0 && (
            <div className="pb-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Recent
              </p>

              <div className="flex flex-wrap gap-2">
                {recent.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => pick(f)}
                    className="rounded-full bg-lav-50 px-3 py-1 text-sm font-medium text-lav-600 transition hover:bg-lav-100"
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.length === 0 && (
            <p className="py-8 text-center text-slate-400">
              No foods found. Try another name or category.
            </p>
          )}

          {results.map((f) => {
            const active = selected?.id === f.id;

            return (
              <button
                key={f.id}
                onClick={() => pick(f)}
                className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition ${
                  active
                    ? "border-lav-500 bg-lav-50"
                    : "border-transparent bg-slate-50 hover:border-lav-200"
                }`}
              >
                <div>
                  <p className="font-medium text-slate-800">{f.name}</p>
                  <p className="text-xs text-slate-400">{f.serving}</p>
                </div>

                {f.iron >= 1.5 && (
                  <span className="flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-500">
                    <Droplet size={12} /> Iron
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          {selected && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="shrink-0 border-t border-lav-100 bg-white"
            >
              <div className="space-y-3 px-6 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-800">
                      {selected.name}
                    </p>

                    <p className="text-sm text-slate-400">
                      {servings} × {selected.serving}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setServings(Math.max(0.5, servings - 0.5))
                      }
                      className="grid h-9 w-9 place-items-center rounded-full bg-lav-50 text-lav-600 transition active:scale-90"
                      aria-label="Fewer servings"
                    >
                      <Minus size={16} />
                    </button>

                    <span className="w-8 text-center font-semibold text-slate-700">
                      {servings}
                    </span>

                    <button
                      onClick={() =>
                        setServings(Math.min(10, servings + 0.5))
                      }
                      className="grid h-9 w-9 place-items-center rounded-full bg-lav-500 text-white transition active:scale-90"
                      aria-label="More servings"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>

                {allergyHits.length > 0 && (
                  <p className="flex items-start gap-2 rounded-2xl bg-rose-50 p-3 text-sm text-rose-500">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    May contain {allergyHits.join(", ").toLowerCase()}, which
                    you listed as an allergy.
                  </p>
                )}

                <button
                  onClick={() => onAdd(selected.id, servings)}
                  className="btn-primary w-full"
                >
                  <Check size={18} />
                  Add to {meal.label.toLowerCase()}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

/* ---------- page ---------- */

export default function Food() {
  const account = getAccount();
  const profile = getProfile() || {};
  const allergies = profile.allergies || [];

  const today = todayKey();

  const [selectedDate, setSelectedDate] = useState(today);
  const [day, setDay] = useState(() => normalizeDay(getMeals(today)));
  const [mealsByDate, setMealsByDate] = useState(() => getAllMeals() || {});
  const [openMeal, setOpenMeal] = useState(null);
  const [mealsLoaded, setMealsLoaded] = useState(false);

  /* Load all saved meal dates from backend */

  useEffect(() => {
    const loadMeals = async () => {
      const token = getToken();

      if (!token) {
        setMealsLoaded(true);
        return;
      }

      try {
        const allMeals = await getMealsApi(token);
        const savedMeals =
          allMeals && typeof allMeals === "object" ? allMeals : {};

        setMealsByDate({
  ...(getAllMeals() || {}),
  ...savedMeals,
});
      } catch (error) {
        console.error("Failed to load meals:", error);
      } finally {
        setMealsLoaded(true);
      }
    };

    loadMeals();
  }, []);

  /* Display meals for the selected date */

  useEffect(() => {
    const savedDay = mealsByDate[selectedDate];

    setDay(
      normalizeDay(
        savedDay || getMeals(selectedDate)
      )
    );
  }, [selectedDate, mealsByDate]);

  /* Update selected date's data */

  const updateSelectedDay = (updatedDay) => {
    const normalized = normalizeDay(updatedDay);

    setDay(normalized);

    setMealsByDate((previous) => ({
      ...previous,
      [selectedDate]: normalized,
    }));
    saveMealsToBackend(selectedDate, normalized);
  };

  /* Save a selected date to backend */

  const saveMealsToBackend = async (date, updatedDay) => {
    const token = getToken();

    if (!token) return;

    try {
      await saveMealsApi(token, date, updatedDay);
    } catch (error) {
      console.error("Failed to save meals:", error);
      alert("Could not save meals. Please try again.");
    }
  };

  /* Add food */

const handleAdd = (foodId, servings) => {
  if (!openMeal) return;

  const updatedDay = addMealEntry(
    openMeal.id,
    foodId,
    servings,
    selectedDate
  );

  updateSelectedDay(updatedDay);
  setOpenMeal(null);
};
const handleAddCustom = (customName) => {
  if (!openMeal || !customName.trim()) return;

  const updatedDay = addCustomMealEntry(
    openMeal.id,
    customName,
    selectedDate
  );

  updateSelectedDay(updatedDay);
  setOpenMeal(null);
};
const handleRemove = (mealId, entryId) => {
  const updatedDay = removeMealEntry(
    mealId,
    entryId,
    selectedDate
  );

  updateSelectedDay(updatedDay);
};

const handleSkip = (mealId, skipped) => {
  const updatedDay = setMealSkipped(
    mealId,
    skipped,
    selectedDate
  );

  updateSelectedDay(updatedDay);
};

  /* Date navigation */

  const changeDate = (amount) => {
    const current = new Date(`${selectedDate}T00:00:00`);
    current.setDate(current.getDate() + amount);

    const nextDate = [
      current.getFullYear(),
      String(current.getMonth() + 1).padStart(2, "0"),
      String(current.getDate()).padStart(2, "0"),
    ].join("-");

    if (nextDate <= today) {
      setSelectedDate(nextDate);
    }
  };

  const isToday = selectedDate === today;

  const allEntries = MEAL_TYPES.flatMap((m) => day[m] || []);
  const totals = sumNutrients(allEntries.map(nutrientsOf));

  // Share of each macro, just for the visual bar.
  const pk = totals.protein * 4;
  const ck = totals.carbs * 4;
  const fk = totals.fat * 9;
  const macroSum = pk + ck + fk;

  const share = (v) => (macroSum ? (v / macroSum) * 100 : 0);

  // Iron: general reference only.
  const ironRef = account?.age === "13–17" ? 15 : 18;
  const ironPct = Math.min(totals.iron / ironRef, 1);

  const loggedIds = new Set(allEntries.map((e) => e.foodId));

  const ironTips = foods
    .filter(
      (f) =>
        f.iron >= 1.5 &&
        !loggedIds.has(f.id) &&
        dietAllowed(profile.diet, f.diet) &&
        !f.allergens.some((a) => allergies.includes(a))
    )
    .sort((a, b) => b.iron - a.iron)
    .slice(0, 5);

  const previousDate = new Date(`${selectedDate}T00:00:00`);
  previousDate.setDate(previousDate.getDate() - 1);

  const canGoPrevious = selectedDate > "1900-01-01";

  const weeklySummary = useMemo(() => {
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T00:00:00`);
    date.setDate(date.getDate() - (6 - index));

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  });

  const dailyData = dates.map((date) => {
    const savedDay = normalizeDay(
      mealsByDate[date] || getMeals(date)
    );

    const entries = MEAL_TYPES.flatMap(
      (meal) => savedDay[meal] || []
    );

    return {
      date,
      totals: sumNutrients(entries.map(nutrientsOf)),
      logged: entries.length > 0,
    };
  });

  const loggedDays = dailyData.filter((d) => d.logged);
  const count = loggedDays.length;

  const total = loggedDays.reduce(
    (sum, d) => ({
      protein: sum.protein + d.totals.protein,
      carbs: sum.carbs + d.totals.carbs,
      fat: sum.fat + d.totals.fat,
      iron: sum.iron + d.totals.iron,
    }),
    { ...zero }
  );

  return {
    daysLogged: count,
    protein: count ? total.protein / count : 0,
    carbs: count ? total.carbs / count : 0,
    fat: count ? total.fat / count : 0,
    iron: count ? total.iron / count : 0,
  };
}, [today, mealsByDate]);

  return (
    <div className="space-y-6">
      {/* Header */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">
            Food
          </h1>

          <p className="mt-1 text-slate-400">
            {formatDate(selectedDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => changeDate(-1)}
            disabled={!canGoPrevious}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-lav-50 disabled:opacity-30"
            aria-label="Previous day"
          >
            <ChevronLeft size={20} />
          </button>

          <label className="flex h-10 items-center gap-2 rounded-xl border border-lav-100 bg-white px-3 text-sm text-slate-600">
            <CalendarDays size={17} className="text-lav-500" />

            <input
              type="date"
              value={selectedDate}
              max={today}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                }
              }}
              className="w-full bg-transparent outline-none"
              aria-label="Choose meal date"
            />
          </label>

          <button
            onClick={() => changeDate(1)}
            disabled={isToday}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-lav-50 disabled:opacity-30"
            aria-label="Next day"
          >
            <ChevronRight size={20} />
          </button>

          {!isToday && (
            <button
              onClick={() => setSelectedDate(today)}
              className="rounded-xl bg-lav-50 px-3 py-2 text-sm font-semibold text-lav-600 transition hover:bg-lav-100"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Loading */}

      {!mealsLoaded && (
        <p className="text-sm text-slate-400">
          Loading your meal history...
        </p>
      )}
{/* Weekly Nutrition Summary */}

<div className="card">
  <div className="flex items-center justify-between">
    <div>
      <h2 className="text-lg font-semibold text-slate-800">
        Weekly Nutrition Summary
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Your average nutrition over the last 7 days
      </p>
    </div>

    <div className="grid h-11 w-11 place-items-center rounded-xl bg-lav-100 text-lav-500">
      <CalendarDays size={20} />
    </div>
  </div>

  <div className="mt-5 rounded-2xl bg-lav-50 p-4">
    <p className="text-2xl font-bold text-lav-600">
      {weeklySummary.daysLogged}/7 days
    </p>
    <p className="text-sm text-slate-500">
      Days with meals recorded
    </p>
  </div>

  {weeklySummary.daysLogged > 0 ? (
    <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div>
        <p className="text-xl font-bold text-rose-500">
          {round1(weeklySummary.protein)} g
        </p>
        <p className="text-sm text-slate-400">Avg. Protein</p>
      </div>

      <div>
        <p className="text-xl font-bold text-amber-500">
          {round1(weeklySummary.carbs)} g
        </p>
        <p className="text-sm text-slate-400">Avg. Carbs</p>
      </div>

      <div>
        <p className="text-xl font-bold text-sky-500">
          {round1(weeklySummary.fat)} g
        </p>
        <p className="text-sm text-slate-400">Avg. Fat</p>
      </div>

      <div>
        <p className="text-xl font-bold text-red-500">
          {round1(weeklySummary.iron)} mg
        </p>
        <p className="text-sm text-slate-400">Avg. Iron</p>
      </div>
    </div>
  ) : (
    <p className="mt-4 text-sm text-slate-400">
      Start recording your meals to see your weekly nutrition summary.
    </p>
  )}

  <p className="mt-4 text-xs text-slate-400">
    Averages are calculated using days with at least one meal recorded.
    Nutrition values are approximate.
  </p>
</div>
      {/* Summary */}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <p className="text-sm font-medium text-slate-400">
            {isToday ? "Today's plate balance" : "Plate balance"}
          </p>

          <p className="mt-1 text-2xl font-bold text-slate-800">
            {allEntries.length === 0
              ? "Nothing logged yet"
              : `${allEntries.length} item${allEntries.length === 1 ? "" : "s"} logged`}
          </p>

          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className="bg-rose-400 transition-all"
              style={{ width: `${share(pk)}%` }}
            />

            <div
              className="bg-amber-400 transition-all"
              style={{ width: `${share(ck)}%` }}
            />

            <div
              className="bg-sky-400 transition-all"
              style={{ width: `${share(fk)}%` }}
            />
          </div>

          <div className="mt-3 grid grid-cols-3 text-center text-sm">
            <div>
              <p className="font-semibold text-rose-500">
                {round1(totals.protein)} g
              </p>
              <p className="text-slate-400">Protein</p>
            </div>

            <div>
              <p className="font-semibold text-amber-500">
                {round1(totals.carbs)} g
              </p>
              <p className="text-slate-400">Carbs</p>
            </div>

            <div>
              <p className="font-semibold text-sky-500">
                {round1(totals.fat)} g
              </p>
              <p className="text-slate-400">Fat</p>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-400">
            No targets here. This is just to help you notice what your
            meals are made of. Every body needs regular, nourishing meals.
          </p>
        </div>

        {/* Iron Boost */}

        <div className="card">
          <p className="flex items-center gap-2 font-semibold text-slate-800">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-red-100 text-red-500">
              <Droplet size={18} />
            </span>
            Iron Boost
          </p>

          <p className="mt-3 text-sm text-slate-500">
            ~{round1(totals.iron)} mg logged {isToday ? "today" : "on this day"} ·
            {" "}general reference about {ironRef} mg/day
          </p>

          <div className="mt-2 h-2.5 rounded-full bg-red-50">
            <motion.div
              className="h-2.5 rounded-full bg-gradient-to-r from-red-300 to-red-500"
              initial={false}
              animate={{ width: `${ironPct * 100}%` }}
              transition={{ duration: 0.6 }}
            />
          </div>

          {ironTips.length > 0 && (
            <>
              <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Iron-rich ideas
              </p>

              <div className="flex flex-wrap gap-2">
                {ironTips.map((f) => (
                  <span
                    key={f.id}
                    className="rounded-full bg-red-50 px-3 py-1 text-sm font-medium text-red-500"
                  >
                    {f.name}
                  </span>
                ))}
              </div>
            </>
          )}

          <p className="mt-4 text-xs text-slate-400">
            Tip: a squeeze of lemon, amla or citrus fruit with iron-rich
            meals helps absorption, and tea or coffee right after meals
            can reduce it. Awareness only, not medical advice. If you
            often feel very tired or dizzy, a doctor can check.
          </p>
        </div>
      </div>

      {/* Meals */}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            {isToday ? "Today's meals" : "Meals for this day"}
          </h2>

          <p className="text-sm text-slate-400">
            Your saved food entries for {formatDate(selectedDate)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {mealMeta.map((m) => {
          const entries = day[m.id] || [];
          const skipped = day.skipped?.[m.id];

          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="card"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`grid h-11 w-11 place-items-center rounded-2xl ${m.tint}`}
                  >
                    <m.icon size={20} />
                  </div>

                  <div>
                    <p className="font-semibold text-slate-800">
                      {m.label}
                    </p>

                    <p className="text-xs text-slate-400">
                      {entries.length > 0
                        ? `${entries.length} item${entries.length === 1 ? "" : "s"}`
                        : "Nothing logged"}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setOpenMeal(m)}
                  className="grid h-10 w-10 place-items-center rounded-full bg-lav-500 text-white shadow-soft transition hover:bg-lav-600 active:scale-90"
                  aria-label={`Add food to ${m.label}`}
                >
                  <Plus size={20} />
                </button>
              </div>

              <div className="mt-4 space-y-2">
                {entries.map((e) => {
  const f = e.foodId ? foodById[e.foodId] : null;
  const foodName = f?.name || e.customName;

  if (!foodName) return null;

  return (
    <div
      key={e.id}
      className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3"
    >
      <div>
        <p className="font-medium text-slate-700">
          {foodName}
        </p>

        <p className="text-xs text-slate-400">
          {f
            ? `${e.servings} × ${f.serving}`
            : "Custom food · Nutrition not available"}
        </p>
      </div>

      <button
        onClick={() => handleRemove(m.id, e.id)}
        className="grid h-8 w-8 place-items-center rounded-full text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
        aria-label={`Remove ${foodName}`}
      >
        <X size={16} />
      </button>
    </div>
  );
})}
                {entries.length === 0 && !skipped && (
                  <button
                    onClick={() => setOpenMeal(m)}
                    className="w-full rounded-2xl border-2 border-dashed border-lav-200 py-4 text-sm font-medium text-lav-500 transition hover:bg-lav-50"
                  >
                    + Add what you ate
                  </button>
                )}

                {skipped && entries.length === 0 && (
                  <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                    Marked as skipped. That's okay 💜
                  </p>
                )}
              </div>

              {entries.length === 0 && (
                <button
                  onClick={() => handleSkip(m.id, !skipped)}
                  className="mt-3 text-sm font-medium text-slate-400 hover:text-lav-600"
                >
                  {skipped ? "Undo skipped" : "I skipped this meal"}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      <p className="text-center text-xs text-slate-400">
        Nutrition values are approximate and for wellness awareness only.
      </p>

      {/* Add-food modal */}

      <AnimatePresence>
        {openMeal && (
          <AddFoodModal
  key={`${openMeal.id}-${selectedDate}`}
  meal={openMeal}
  profile={profile}
  onAdd={handleAdd}
  onAddCustom={handleAddCustom}
  onClose={() => setOpenMeal(null)}
/>
        )}
      </AnimatePresence>
    </div>
  );
}
