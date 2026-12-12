/* GymBro — база продуктов (КБЖУ на 100 г) и расчёт норм. Окно: GymNutrition.
   Значения усреднены по открытым таблицам (USDA, Роскачество) и округлены. */
(function (global) {
  "use strict";

  /* k: ккал, p: белок, f: жиры, c: углеводы — на 100 г */
  var FOODS = [
    { id: "chicken_breast", name: "Куриная грудка (готовая)", cat: "Мясо и рыба", k: 165, p: 31, f: 3.6, c: 0 },
    { id: "chicken_thigh", name: "Куриное бедро (готовое)", cat: "Мясо и рыба", k: 209, p: 26, f: 11, c: 0 },
    { id: "turkey", name: "Индейка (готовая)", cat: "Мясо и рыба", k: 135, p: 29, f: 1, c: 0 },
    { id: "beef_lean", name: "Говядина постная (готовая)", cat: "Мясо и рыба", k: 217, p: 26, f: 12, c: 0 },
    { id: "pork_lean", name: "Свинина постная (готовая)", cat: "Мясо и рыба", k: 242, p: 27, f: 14, c: 0 },
    { id: "salmon", name: "Лосось (готовый)", cat: "Мясо и рыба", k: 208, p: 20, f: 13, c: 0 },
    { id: "tuna_can", name: "Тунец консервированный", cat: "Мясо и рыба", k: 116, p: 26, f: 1, c: 0 },
    { id: "cod", name: "Треска (готовая)", cat: "Мясо и рыба", k: 82, p: 18, f: 0.7, c: 0 },
    { id: "egg", name: "Яйцо куриное", cat: "Яйца и молочка", k: 155, p: 13, f: 11, c: 1.1 },
    { id: "egg_white", name: "Белок яичный", cat: "Яйца и молочка", k: 52, p: 11, f: 0.2, c: 0.7 },
    { id: "cottage", name: "Творог 5%", cat: "Яйца и молочка", k: 121, p: 17, f: 5, c: 1.8 },
    { id: "cottage_0", name: "Творог обезжиренный", cat: "Яйца и молочка", k: 82, p: 18, f: 0.5, c: 1.5 },
    { id: "greek_yogurt", name: "Греческий йогурт 2%", cat: "Яйца и молочка", k: 73, p: 10, f: 2, c: 3.6 },
    { id: "kefir", name: "Кефир 1%", cat: "Яйца и молочка", k: 40, p: 3, f: 1, c: 4 },
    { id: "milk", name: "Молоко 2.5%", cat: "Яйца и молочка", k: 52, p: 2.9, f: 2.5, c: 4.7 },
    { id: "cheese", name: "Сыр твёрдый", cat: "Яйца и молочка", k: 364, p: 25, f: 28, c: 1 },
    { id: "rice_dry", name: "Рис (сухой)", cat: "Крупы и хлеб", k: 344, p: 7, f: 0.7, c: 78 },
    { id: "rice_cooked", name: "Рис (отварной)", cat: "Крупы и хлеб", k: 130, p: 2.7, f: 0.3, c: 28 },
    { id: "buckwheat_dry", name: "Гречка (сухая)", cat: "Крупы и хлеб", k: 343, p: 12, f: 3.3, c: 62 },
    { id: "buckwheat_cooked", name: "Гречка (отварная)", cat: "Крупы и хлеб", k: 110, p: 4, f: 1.1, c: 21 },
    { id: "oats_dry", name: "Овсянка (сухая)", cat: "Крупы и хлеб", k: 366, p: 12, f: 6, c: 62 },
    { id: "oats_cooked", name: "Овсянка (на воде)", cat: "Крупы и хлеб", k: 88, p: 3, f: 1.7, c: 15 },
    { id: "pasta_dry", name: "Макароны (сухие)", cat: "Крупы и хлеб", k: 371, p: 13, f: 1.5, c: 71 },
    { id: "pasta_cooked", name: "Макароны (отварные)", cat: "Крупы и хлеб", k: 158, p: 5.8, f: 0.9, c: 31 },
    { id: "bread", name: "Хлеб цельнозерновой", cat: "Крупы и хлеб", k: 247, p: 10, f: 3.4, c: 41 },
    { id: "bread_white", name: "Хлеб белый", cat: "Крупы и хлеб", k: 265, p: 9, f: 3.2, c: 49 },
    { id: "potato", name: "Картофель (варёный)", cat: "Овощи и фрукты", k: 87, p: 1.9, f: 0.1, c: 20 },
    { id: "banana", name: "Банан", cat: "Овощи и фрукты", k: 89, p: 1.1, f: 0.3, c: 23 },
    { id: "apple", name: "Яблоко", cat: "Овощи и фрукты", k: 52, p: 0.3, f: 0.2, c: 14 },
    { id: "orange", name: "Апельсин", cat: "Овощи и фрукты", k: 47, p: 0.9, f: 0.1, c: 12 },
    { id: "grapes", name: "Виноград", cat: "Овощи и фрукты", k: 69, p: 0.7, f: 0.2, c: 18 },
    { id: "broccoli", name: "Брокколи (пареная)", cat: "Овощи и фрукты", k: 35, p: 2.4, f: 0.4, c: 7 },
    { id: "tomato", name: "Помидор", cat: "Овощи и фрукты", k: 18, p: 0.9, f: 0.2, c: 3.9 },
    { id: "cucumber", name: "Огурец", cat: "Овощи и фрукты", k: 15, p: 0.7, f: 0.1, c: 3.6 },
    { id: "pepper", name: "Перец болгарский", cat: "Овощи и фрукты", k: 26, p: 1, f: 0.3, c: 6 },
    { id: "salad_mix", name: "Салат микс", cat: "Овощи и фрукты", k: 15, p: 1.4, f: 0.2, c: 2.9 },
    { id: "beans_boiled", name: "Фасоль отварная", cat: "Овощи и фрукты", k: 127, p: 8.7, f: 0.5, c: 23 },
    { id: "corn_can", name: "Кукуруза консервированная", cat: "Овощи и фрукты", k: 96, p: 3, f: 1.6, c: 19 },
    { id: "nuts_mix", name: "Орехи (смесь)", cat: "Орехи и сладкое", k: 607, p: 15, f: 54, c: 21 },
    { id: "peanut", name: "Арахис", cat: "Орехи и сладкое", k: 567, p: 26, f: 49, c: 16 },
    { id: "almond", name: "Миндаль", cat: "Орехи и сладкое", k: 579, p: 21, f: 50, c: 22 },
    { id: "peanut_butter", name: "Арахисовая паста", cat: "Орехи и сладкое", k: 588, p: 25, f: 50, c: 20 },
    { id: "dark_choco", name: "Шоколад тёмный", cat: "Орехи и сладкое", k: 546, p: 4.8, f: 31, c: 61 },
    { id: "honey", name: "Мёд", cat: "Орехи и сладкое", k: 304, p: 0.3, f: 0, c: 82 },
    { id: "oil_olive", name: "Оливковое масло", cat: "Масла и соусы", k: 884, p: 0, f: 100, c: 0 },
    { id: "oil_sunflower", name: "Подсолнечное масло", cat: "Масла и соусы", k: 899, p: 0, f: 99.9, c: 0 },
    { id: "butter", name: "Масло сливочное", cat: "Масла и соусы", k: 717, p: 0.9, f: 81, c: 0.1 },
    { id: "avocado", name: "Авокадо", cat: "Масла и соусы", k: 160, p: 2, f: 15, c: 9 },
    { id: "sour_cream", name: "Сметана 15%", cat: "Масла и соусы", k: 158, p: 2.6, f: 15, c: 3 },
    { id: "ketchup", name: "Кетчуп", cat: "Масла и соусы", k: 112, p: 1.7, f: 0.1, c: 27 },
    { id: "protein_powder", name: "Протеин (сывороточный)", cat: "Спортпит", k: 380, p: 78, f: 5, c: 8 },
    { id: "gainer", name: "Гейнер", cat: "Спортпит", k: 380, p: 10, f: 3, c: 80 },
    { id: "whey_bar", name: "Протеиновый батончик", cat: "Спортпит", k: 200, p: 20, f: 7, c: 18 },
  ];

  var FOOD_MAP = new Map(FOODS.map((f) => [f.id, f]));

  var MEALS = ["Завтрак", "Обед", "Ужин", "Перекус"];

  /* ---------------- Нормы (Миффлин–Сан Жеор) ---------------- */
  var ACTIVITY = {
    1: { label: "Минимальная", k: 1.2, desc: "сидячий образ жизни" },
    2: { label: "Лёгкая", k: 1.375, desc: "тренировки 1–3 раза в неделю" },
    3: { label: "Средняя", k: 1.55, desc: "тренировки 3–5 раз в неделю" },
    4: { label: "Высокая", k: 1.725, desc: "тренировки 6–7 раз в неделю" },
    5: { label: "Очень высокая", k: 1.9, desc: "физическая работа + тренировки" },
  };
  var GOAL_ADJ = { cut: -0.18, maintain: 0, bulk: 0.12 };
  var PROTEIN_G = { cut: 2.0, maintain: 1.7, bulk: 1.8 };
  /* доля калорий из жиров — в диапазоне 20–35% (рекомендации по здоровому питанию) */
  var FAT_PCT = { cut: 0.26, maintain: 0.27, bulk: 0.24 };
  var FAT_MIN_G = 0.8;   /* не ниже 0.8 г/кг для гормонального фона */

  function calcTargets(profile, activity, goal) {
    var age = Number(profile.age), height = Number(profile.height), weight = Number(profile.weight);
    if (!(age > 10 && height > 100 && weight > 30)) return null;
    var sex = profile.sex === "f" ? "f" : "m";
    /* Миффлин — Сан Жеор, 1990 */
    var bmr = sex === "f"
      ? 10 * weight + 6.25 * height - 5 * age - 161
      : 10 * weight + 6.25 * height - 5 * age + 5;
    var act = ACTIVITY[activity] || ACTIVITY[2];
    var tdee = bmr * act.k;
    var kcal = Math.round(tdee * (1 + (GOAL_ADJ[goal] || 0)) / 10) * 10;
    var protein = Math.round(weight * (PROTEIN_G[goal] || 1.7));
    var fat = Math.max(Math.round(weight * FAT_MIN_G), Math.round((kcal * (FAT_PCT[goal] || 0.27)) / 9));
    var carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
    return {
      kcal: kcal, protein: protein, fat: fat, carbs: carbs,
      bmr: Math.round(bmr), tdee: Math.round(tdee),
    };
  }

  /* КБЖУ порции: grams — вес в граммах */
  function scale(food, grams) {
    var k = grams / 100;
    return {
      kcal: Math.round(food.k * k),
      p: Math.round(food.p * k * 10) / 10,
      f: Math.round(food.f * k * 10) / 10,
      c: Math.round(food.c * k * 10) / 10,
    };
  }

  global.GymNutrition = {
    FOODS: FOODS, FOOD_MAP: FOOD_MAP, MEALS: MEALS,
    ACTIVITY: ACTIVITY, calcTargets: calcTargets, scale: scale,
  };
})(window);