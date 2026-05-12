import React, { useState, useEffect, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, BarChart, Bar } from 'recharts';

// ==================== LOCAL STORAGE KEYS ====================
const STORAGE_KEYS = {
  USERS: 'musclegang_users',
  CURRENT_USER: 'musclegang_current_user',
  USER_DATA_PREFIX: 'musclegang_data_'
};

// ==================== USER MANAGEMENT FUNCTIONS ====================
const getUsersFromStorage = () => {
  try {
    const users = localStorage.getItem(STORAGE_KEYS.USERS);
    return users ? JSON.parse(users) : [];
  } catch (e) {
    console.error('Error reading users from storage:', e);
    return [];
  }
};

const saveUsersToStorage = (users) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch (e) {
    console.error('Error saving users to storage:', e);
  }
};

const getCurrentUserFromStorage = () => {
  try {
    const userId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    return userId ? parseInt(userId) : null;
  } catch (e) {
    console.error('Error reading current user:', e);
    return null;
  }
};

const setCurrentUserInStorage = (userId) => {
  try {
    if (userId) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, userId.toString());
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  } catch (e) {
    console.error('Error setting current user:', e);
  }
};

const getUserDataFromStorage = (userId) => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.USER_DATA_PREFIX + userId);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error('Error reading user data:', e);
    return null;
  }
};

const saveUserDataToStorage = (userId, data) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_DATA_PREFIX + userId, JSON.stringify(data));
  } catch (e) {
    console.error('Error saving user data:', e);
  }
};

const deleteUserDataFromStorage = (userId) => {
  try {
    localStorage.removeItem(STORAGE_KEYS.USER_DATA_PREFIX + userId);
  } catch (e) {
    console.error('Error deleting user data:', e);
  }
};

// ==================== MACRO CALCULATOR ====================
// Activity level multipliers for TDEE calculation
const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,        // Little to no exercise
  light: 1.375,          // Light exercise 1-3 days/week
  moderate: 1.55,        // Moderate exercise 3-5 days/week
  active: 1.725,         // Hard exercise 6-7 days/week
  very_active: 1.9,      // Very hard exercise, physical job
};

const ACTIVITY_LABELS = {
  sedentary: 'Sedentary (little/no exercise)',
  light: 'Light (1-3 days/week)',
  moderate: 'Moderate (3-5 days/week)',
  active: 'Active (6-7 days/week)',
  very_active: 'Very Active (physical job)',
};

// Goal adjustments (calorie modification)
const GOAL_CALORIE_ADJUSTMENTS = {
  weight_loss: -500,     // 500 calorie deficit
  muscle_gain: 300,      // 300 calorie surplus
  maintenance: 0,
  energy: 0,
  health: 0,
};

// Macro ratios by goal (protein/carbs/fat as percentages)
const MACRO_RATIOS = {
  weight_loss: { protein: 0.35, carbs: 0.35, fat: 0.30 },
  muscle_gain: { protein: 0.30, carbs: 0.45, fat: 0.25 },
  maintenance: { protein: 0.25, carbs: 0.50, fat: 0.25 },
  energy: { protein: 0.20, carbs: 0.55, fat: 0.25 },
  health: { protein: 0.25, carbs: 0.45, fat: 0.30 },
};

// Diet-specific macro adjustments
const DIET_MACRO_OVERRIDES = {
  keto: { protein: 0.25, carbs: 0.05, fat: 0.70 },
  paleo: { protein: 0.30, carbs: 0.35, fat: 0.35 },
};

// Calculate Basal Metabolic Rate using Mifflin-St Jeor equation
const calculateBMR = (weightKg, heightCm, age, gender = 'female') => {
  if (gender === 'male') {
    return 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  }
  return 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
};

// Calculate Total Daily Energy Expenditure
const calculateTDEE = (bmr, activityLevel = 'moderate') => {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.moderate;
  return Math.round(bmr * multiplier);
};

// Calculate target calories based on TDEE and goal
const calculateTargetCalories = (tdee, goal = 'maintenance') => {
  const adjustment = GOAL_CALORIE_ADJUSTMENTS[goal] || 0;
  return Math.round(tdee + adjustment);
};

// Calculate macros in grams from calories and ratios
const calculateMacroGrams = (calories, ratios) => {
  return {
    protein: Math.round((calories * ratios.protein) / 4),
    carbs: Math.round((calories * ratios.carbs) / 4),
    fat: Math.round((calories * ratios.fat) / 9),
  };
};

// Get macro ratios based on goal and diet type
const getMacroRatios = (goal, dietType) => {
  if (DIET_MACRO_OVERRIDES[dietType]) {
    return DIET_MACRO_OVERRIDES[dietType];
  }
  return MACRO_RATIOS[goal] || MACRO_RATIOS.maintenance;
};

// Main function: Calculate all recommended macros
const calculateRecommendedMacros = ({
  weightKg,
  weightLbs,
  heightCm,
  heightFeet,
  heightInches,
  age = 30,
  gender = 'female',
  activityLevel = 'moderate',
  goal = 'maintenance',
  dietType = 'omnivore',
  customMacros = null,
}) => {
  // Convert units if needed
  const weight = weightKg || (weightLbs ? weightLbs * 0.453592 : 65);
  const totalInches = heightCm ? heightCm / 2.54 : ((heightFeet || 5) * 12 + (heightInches || 6));
  const height = totalInches * 2.54;

  // Calculate base values
  const bmr = calculateBMR(weight, height, age, gender);
  const tdee = calculateTDEE(bmr, activityLevel);
  const targetCalories = calculateTargetCalories(tdee, goal);
  
  // Get macro ratios
  const ratios = getMacroRatios(goal, dietType);
  
  // Calculate macro grams
  let macros = calculateMacroGrams(targetCalories, ratios);
  
  // Override with custom macros if provided
  if (customMacros) {
    if (customMacros.protein) macros.protein = parseInt(customMacros.protein);
    if (customMacros.carbs) macros.carbs = parseInt(customMacros.carbs);
    if (customMacros.fat) macros.fat = parseInt(customMacros.fat);
  }

  // Recalculate total calories based on final macros
  const actualCalories = macros.protein * 4 + macros.carbs * 4 + macros.fat * 9;

  return {
    bmr: Math.round(bmr),
    tdee,
    targetCalories,
    actualCalories,
    macros,
    ratios,
  };
};

// Distribute macros across meals and snacks
const distributeMacros = (dailyMacros, mealsPerDay = 3, snacksPerDay = 1) => {
  const mealPortion = snacksPerDay > 0 ? 0.80 : 1.0;
  const snackPortion = snacksPerDay > 0 ? 0.20 : 0;

  const mealMacros = {
    protein: Math.round((dailyMacros.protein * mealPortion) / mealsPerDay),
    carbs: Math.round((dailyMacros.carbs * mealPortion) / mealsPerDay),
    fat: Math.round((dailyMacros.fat * mealPortion) / mealsPerDay),
  };

  const snackMacros = snacksPerDay > 0 ? {
    protein: Math.round((dailyMacros.protein * snackPortion) / snacksPerDay),
    carbs: Math.round((dailyMacros.carbs * snackPortion) / snacksPerDay),
    fat: Math.round((dailyMacros.fat * snackPortion) / snacksPerDay),
  } : null;

  mealMacros.calories = mealMacros.protein * 4 + mealMacros.carbs * 4 + mealMacros.fat * 9;
  if (snackMacros) {
    snackMacros.calories = snackMacros.protein * 4 + snackMacros.carbs * 4 + snackMacros.fat * 9;
  }

  return {
    perMeal: mealMacros,
    perSnack: snackMacros,
  };
};

// ==================== CYCLE PHASE NUTRITION ====================
// Phase-specific nutritional guidelines
const PHASE_NUTRITION = {
  menstrual: {
    macroAdjustments: {
      protein: 1.0,
      carbs: 1.05,  // Slight increase for energy
      fat: 1.0,
      calories: 1.0,
    },
    priorityNutrients: [
      { name: 'Iron', reason: 'Replenish iron lost during menstruation' },
      { name: 'Vitamin C', reason: 'Enhances iron absorption' },
      { name: 'Vitamin B12', reason: 'Supports energy and red blood cell production' },
      { name: 'Omega-3', reason: 'May help reduce cramping and inflammation' },
      { name: 'Magnesium', reason: 'Helps with cramps and mood' },
    ],
    foodsToEmphasize: [
      'leafy greens (spinach, kale)',
      'lean red meat',
      'legumes and lentils',
      'citrus fruits',
      'dark chocolate',
      'fatty fish (salmon, sardines)',
      'pumpkin seeds',
      'warm soups and stews',
    ],
    foodsToLimit: [
      'high sodium foods (may increase bloating)',
      'caffeine (may worsen cramps)',
      'alcohol',
      'processed foods',
    ],
    mealCharacteristics: [
      'warming and comforting',
      'iron-rich proteins',
      'easy to digest',
      'anti-inflammatory ingredients',
    ],
    hydrationNote: 'Stay well hydrated; warm herbal teas can be soothing',
  },

  follicular: {
    macroAdjustments: {
      protein: 1.0,
      carbs: 1.0,
      fat: 1.0,
      calories: 1.0,
    },
    priorityNutrients: [
      { name: 'Protein', reason: 'Support muscle building during high-energy phase' },
      { name: 'B Vitamins', reason: 'Support energy metabolism' },
      { name: 'Zinc', reason: 'Supports hormone production' },
      { name: 'Vitamin E', reason: 'Supports follicle development' },
    ],
    foodsToEmphasize: [
      'fermented foods (kimchi, sauerkraut, yogurt)',
      'sprouted grains',
      'fresh vegetables',
      'lean proteins',
      'eggs',
      'nuts and seeds',
      'avocado',
      'light salads',
    ],
    foodsToLimit: [
      'heavy, greasy foods',
      'excessive processed sugar',
    ],
    mealCharacteristics: [
      'fresh and vibrant',
      'variety of colors',
      'lighter preparations',
      'experiment with new foods',
    ],
    hydrationNote: 'Good time to try new smoothies and fresh juices',
  },

  ovulatory: {
    macroAdjustments: {
      protein: 1.0,
      carbs: 0.95,  // Slightly lower carbs
      fat: 1.0,
      calories: 0.98,
    },
    priorityNutrients: [
      { name: 'Fiber', reason: 'Supports estrogen metabolism' },
      { name: 'Antioxidants', reason: 'Support cellular health' },
      { name: 'Glutathione', reason: 'Supports liver detoxification' },
    ],
    foodsToEmphasize: [
      'raw fruits and vegetables',
      'cruciferous vegetables (broccoli, cauliflower)',
      'berries',
      'quinoa',
      'light fish',
      'almonds',
      'sunflower seeds',
      'fresh herbs',
    ],
    foodsToLimit: [
      'heavy dairy',
      'fried foods',
      'excess sodium',
    ],
    mealCharacteristics: [
      'light and fresh',
      'raw or lightly cooked',
      'colorful and antioxidant-rich',
      'smaller portions if energy is high',
    ],
    hydrationNote: 'Focus on hydrating foods; lighter beverages',
  },

  luteal: {
    macroAdjustments: {
      protein: 1.05,
      carbs: 1.10,  // Increased carb needs
      fat: 1.05,
      calories: 1.05, // Slight increase (BMR naturally rises)
    },
    priorityNutrients: [
      { name: 'Complex Carbs', reason: 'Stabilize blood sugar and mood' },
      { name: 'Magnesium', reason: 'Reduces PMS symptoms, supports mood' },
      { name: 'Calcium', reason: 'May reduce PMS symptoms' },
      { name: 'Vitamin B6', reason: 'Supports serotonin production' },
      { name: 'Tryptophan', reason: 'Precursor to serotonin' },
    ],
    foodsToEmphasize: [
      'complex carbs (sweet potato, brown rice, oats)',
      'root vegetables',
      'dark leafy greens',
      'bananas',
      'turkey',
      'chickpeas',
      'sesame seeds',
      'dark chocolate (in moderation)',
      'warm cooked meals',
    ],
    foodsToLimit: [
      'refined sugar (can worsen mood swings)',
      'caffeine (may increase anxiety)',
      'alcohol (can worsen PMS)',
      'high sodium foods (increases water retention)',
    ],
    mealCharacteristics: [
      'satiating and grounding',
      'complex carbohydrate focused',
      'blood sugar stabilizing',
      'warm and cooked (easier to digest)',
    ],
    hydrationNote: 'Reduce caffeine; herbal teas like chamomile can help',
  },

  not_tracking: {
    macroAdjustments: {
      protein: 1.0,
      carbs: 1.0,
      fat: 1.0,
      calories: 1.0,
    },
    priorityNutrients: [],
    foodsToEmphasize: [
      'balanced variety of whole foods',
      'lean proteins',
      'whole grains',
      'fruits and vegetables',
      'healthy fats',
    ],
    foodsToLimit: [
      'processed foods',
      'excessive sugar',
      'excessive sodium',
    ],
    mealCharacteristics: [
      'balanced macros',
      'variety of nutrients',
      'whole food focused',
    ],
    hydrationNote: 'Aim for 8+ glasses of water daily',
  },
};

// Get nutritional guidance for a specific cycle phase
const getPhaseNutrition = (phase = 'not_tracking') => {
  const phaseKey = phase?.toLowerCase().replace(' ', '_') || 'not_tracking';
  return PHASE_NUTRITION[phaseKey] || PHASE_NUTRITION.not_tracking;
};

// Apply phase adjustments to base macros
const applyPhaseAdjustments = (baseMacros, phase = 'not_tracking') => {
  const nutrition = getPhaseNutrition(phase);
  const adjustments = nutrition.macroAdjustments;

  return {
    protein: Math.round(baseMacros.protein * adjustments.protein),
    carbs: Math.round(baseMacros.carbs * adjustments.carbs),
    fat: Math.round(baseMacros.fat * adjustments.fat),
    calories: Math.round(
      (baseMacros.calories || 
        baseMacros.protein * 4 + baseMacros.carbs * 4 + baseMacros.fat * 9) 
      * adjustments.calories
    ),
  };
};

// Get a user-friendly summary of phase nutrition
const getPhaseSummary = (phase = 'not_tracking') => {
  const nutrition = getPhaseNutrition(phase);

  if (phase === 'not_tracking' || !phase) {
    return 'Your meal plan focuses on balanced, whole-food nutrition.';
  }

  const topNutrients = nutrition.priorityNutrients
    .slice(0, 3)
    .map(n => n.name)
    .join(', ');

  const phaseName = phase.charAt(0).toUpperCase() + phase.slice(1);
  return `During the ${phaseName.toLowerCase()} phase, your meal plan emphasizes ${topNutrients}.`;
};

// ==================== WORKOUT CONFIGURATIONS ====================
// Workout type configurations
const WORKOUT_TYPES = {
  cardio: {
    name: 'Cardio',
    icon: '◎',
    color: '#FF4D4D',
    fields: ['duration', 'distance', 'heartRate', 'cardioType'],
    units: { duration: 'min', distance: 'km', heartRate: 'bpm' }
  },
  weights: {
    name: 'Weight Lifting',
    icon: '▬',
    color: '#4DFFB8',
    fields: ['duration', 'exercises'],
    units: { duration: 'min' }
  },
  pilates: {
    name: 'Pilates',
    icon: '◇',
    color: '#FFD54D',
    fields: ['duration', 'exercises'],
    units: { duration: 'min' }
  },
  yoga: {
    name: 'Yoga',
    icon: '△',
    color: '#4DD4FF',
    fields: ['duration', 'exercises'],
    units: { duration: 'min' }
  },
  hiit: {
    name: 'HIIT',
    icon: '⚡',
    color: '#FF4DDB',
    fields: ['duration', 'rounds', 'exercises'],
    units: { duration: 'min', rounds: 'rounds' }
  },
  swimming: {
    name: 'Swimming',
    icon: '≋',
    color: '#4D8CFF',
    fields: ['duration', 'distance', 'laps'],
    units: { duration: 'min', distance: 'm', laps: 'laps' }
  }
};

const CARDIO_TYPES = [
  { value: 'running', label: 'Running', icon: '🏃' },
  { value: 'cycling', label: 'Cycling', icon: '🚴' },
  { value: 'rowing', label: 'Rowing', icon: '🚣' },
  { value: 'swimming', label: 'Swimming', icon: '🏊' },
  { value: 'elliptical', label: 'Elliptical', icon: '⭕' },
  { value: 'stairmaster', label: 'Stair Climber', icon: '🪜' },
  { value: 'jump_rope', label: 'Jump Rope', icon: '⚡' },
  { value: 'walking', label: 'Walking', icon: '🚶' },
  { value: 'hiking', label: 'Hiking', icon: '🥾' },
  { value: 'dance', label: 'Dance', icon: '💃' },
  { value: 'boxing', label: 'Boxing', icon: '🥊' },
  { value: 'other', label: 'Other', icon: '◎' }
];

// Fitness Goals
const FITNESS_GOALS = [
  { value: 'build_muscle', label: 'Build Muscle', icon: '💪', description: 'Increase muscle mass and strength' },
  { value: 'lose_weight', label: 'Lose Weight', icon: '🔥', description: 'Burn fat and reduce body weight' },
  { value: 'increase_strength', label: 'Increase Strength', icon: '🏋️', description: 'Lift heavier weights' },
  { value: 'improve_endurance', label: 'Improve Endurance', icon: '🫀', description: 'Better cardiovascular fitness' },
  { value: 'tone_body', label: 'Tone & Define', icon: '✨', description: 'Lean muscle definition' },
  { value: 'general_fitness', label: 'General Fitness', icon: '⚡', description: 'Overall health improvement' }
];

const EXPERIENCE_LEVELS = [
  { value: 'beginner', label: 'Beginner', description: '0-6 months training' },
  { value: 'intermediate', label: 'Intermediate', description: '6 months - 2 years' },
  { value: 'advanced', label: 'Advanced', description: '2+ years consistent training' }
];

const DAYS_PER_WEEK = [3, 4, 5, 6];

// Workout templates for plan generation
const WORKOUT_TEMPLATES = {
  push: {
    name: 'Push Day',
    type: 'weights',
    exercises: {
      beginner: [
        { name: 'Bench Press', sets: 3, reps: 10 },
        { name: 'Overhead Press', sets: 3, reps: 10 },
        { name: 'Incline Dumbbell Press', sets: 3, reps: 12 },
        { name: 'Tricep Pushdowns', sets: 3, reps: 12 },
        { name: 'Lateral Raises', sets: 3, reps: 15 }
      ],
      intermediate: [
        { name: 'Bench Press', sets: 4, reps: 8 },
        { name: 'Overhead Press', sets: 4, reps: 8 },
        { name: 'Incline Dumbbell Press', sets: 3, reps: 10 },
        { name: 'Dips', sets: 3, reps: 10 },
        { name: 'Tricep Pushdowns', sets: 3, reps: 12 },
        { name: 'Lateral Raises', sets: 4, reps: 12 }
      ],
      advanced: [
        { name: 'Bench Press', sets: 5, reps: 5 },
        { name: 'Overhead Press', sets: 4, reps: 6 },
        { name: 'Incline Dumbbell Press', sets: 4, reps: 8 },
        { name: 'Weighted Dips', sets: 3, reps: 8 },
        { name: 'Cable Flyes', sets: 3, reps: 12 },
        { name: 'Tricep Pushdowns', sets: 4, reps: 10 },
        { name: 'Lateral Raises', sets: 4, reps: 12 }
      ]
    }
  },
  pull: {
    name: 'Pull Day',
    type: 'weights',
    exercises: {
      beginner: [
        { name: 'Lat Pulldowns', sets: 3, reps: 10 },
        { name: 'Seated Cable Rows', sets: 3, reps: 10 },
        { name: 'Dumbbell Rows', sets: 3, reps: 10 },
        { name: 'Face Pulls', sets: 3, reps: 15 },
        { name: 'Bicep Curls', sets: 3, reps: 12 }
      ],
      intermediate: [
        { name: 'Pull-Ups', sets: 4, reps: 8 },
        { name: 'Barbell Rows', sets: 4, reps: 8 },
        { name: 'Seated Cable Rows', sets: 3, reps: 10 },
        { name: 'Face Pulls', sets: 3, reps: 15 },
        { name: 'Hammer Curls', sets: 3, reps: 10 },
        { name: 'Barbell Curls', sets: 3, reps: 10 }
      ],
      advanced: [
        { name: 'Weighted Pull-Ups', sets: 4, reps: 6 },
        { name: 'Barbell Rows', sets: 4, reps: 6 },
        { name: 'T-Bar Rows', sets: 4, reps: 8 },
        { name: 'Seated Cable Rows', sets: 3, reps: 10 },
        { name: 'Face Pulls', sets: 4, reps: 12 },
        { name: 'Barbell Curls', sets: 4, reps: 8 },
        { name: 'Hammer Curls', sets: 3, reps: 10 }
      ]
    }
  },
  legs: {
    name: 'Leg Day',
    type: 'weights',
    exercises: {
      beginner: [
        { name: 'Goblet Squats', sets: 3, reps: 12 },
        { name: 'Leg Press', sets: 3, reps: 12 },
        { name: 'Romanian Deadlifts', sets: 3, reps: 10 },
        { name: 'Leg Curls', sets: 3, reps: 12 },
        { name: 'Calf Raises', sets: 3, reps: 15 }
      ],
      intermediate: [
        { name: 'Squats', sets: 4, reps: 8 },
        { name: 'Romanian Deadlifts', sets: 4, reps: 8 },
        { name: 'Leg Press', sets: 3, reps: 10 },
        { name: 'Walking Lunges', sets: 3, reps: 12 },
        { name: 'Leg Curls', sets: 3, reps: 12 },
        { name: 'Calf Raises', sets: 4, reps: 12 }
      ],
      advanced: [
        { name: 'Squats', sets: 5, reps: 5 },
        { name: 'Romanian Deadlifts', sets: 4, reps: 6 },
        { name: 'Front Squats', sets: 4, reps: 8 },
        { name: 'Bulgarian Split Squats', sets: 3, reps: 10 },
        { name: 'Leg Curls', sets: 4, reps: 10 },
        { name: 'Leg Extensions', sets: 3, reps: 12 },
        { name: 'Calf Raises', sets: 5, reps: 10 }
      ]
    }
  },
  upper: {
    name: 'Upper Body',
    type: 'weights',
    exercises: {
      beginner: [
        { name: 'Bench Press', sets: 3, reps: 10 },
        { name: 'Lat Pulldowns', sets: 3, reps: 10 },
        { name: 'Overhead Press', sets: 3, reps: 10 },
        { name: 'Seated Cable Rows', sets: 3, reps: 10 },
        { name: 'Bicep Curls', sets: 2, reps: 12 },
        { name: 'Tricep Pushdowns', sets: 2, reps: 12 }
      ],
      intermediate: [
        { name: 'Bench Press', sets: 4, reps: 8 },
        { name: 'Barbell Rows', sets: 4, reps: 8 },
        { name: 'Overhead Press', sets: 3, reps: 10 },
        { name: 'Pull-Ups', sets: 3, reps: 8 },
        { name: 'Dumbbell Flyes', sets: 3, reps: 12 },
        { name: 'Face Pulls', sets: 3, reps: 15 },
        { name: 'Bicep Curls', sets: 3, reps: 10 }
      ],
      advanced: [
        { name: 'Bench Press', sets: 4, reps: 6 },
        { name: 'Weighted Pull-Ups', sets: 4, reps: 6 },
        { name: 'Overhead Press', sets: 4, reps: 6 },
        { name: 'Barbell Rows', sets: 4, reps: 6 },
        { name: 'Incline Dumbbell Press', sets: 3, reps: 10 },
        { name: 'Cable Rows', sets: 3, reps: 10 },
        { name: 'Lateral Raises', sets: 4, reps: 12 },
        { name: 'Tricep Dips', sets: 3, reps: 10 }
      ]
    }
  },
  lower: {
    name: 'Lower Body',
    type: 'weights',
    exercises: {
      beginner: [
        { name: 'Goblet Squats', sets: 3, reps: 12 },
        { name: 'Leg Press', sets: 3, reps: 12 },
        { name: 'Romanian Deadlifts', sets: 3, reps: 10 },
        { name: 'Leg Curls', sets: 3, reps: 12 },
        { name: 'Calf Raises', sets: 3, reps: 15 }
      ],
      intermediate: [
        { name: 'Squats', sets: 4, reps: 8 },
        { name: 'Romanian Deadlifts', sets: 4, reps: 8 },
        { name: 'Leg Press', sets: 3, reps: 10 },
        { name: 'Walking Lunges', sets: 3, reps: 12 },
        { name: 'Leg Curls', sets: 3, reps: 12 },
        { name: 'Calf Raises', sets: 4, reps: 12 }
      ],
      advanced: [
        { name: 'Squats', sets: 5, reps: 5 },
        { name: 'Deadlifts', sets: 4, reps: 5 },
        { name: 'Front Squats', sets: 4, reps: 8 },
        { name: 'Bulgarian Split Squats', sets: 3, reps: 10 },
        { name: 'Glute Ham Raises', sets: 3, reps: 10 },
        { name: 'Calf Raises', sets: 5, reps: 10 }
      ]
    }
  },
  fullBody: {
    name: 'Full Body',
    type: 'weights',
    exercises: {
      beginner: [
        { name: 'Goblet Squats', sets: 3, reps: 10 },
        { name: 'Bench Press', sets: 3, reps: 10 },
        { name: 'Lat Pulldowns', sets: 3, reps: 10 },
        { name: 'Romanian Deadlifts', sets: 3, reps: 10 },
        { name: 'Overhead Press', sets: 2, reps: 10 }
      ],
      intermediate: [
        { name: 'Squats', sets: 4, reps: 8 },
        { name: 'Bench Press', sets: 4, reps: 8 },
        { name: 'Barbell Rows', sets: 4, reps: 8 },
        { name: 'Romanian Deadlifts', sets: 3, reps: 10 },
        { name: 'Overhead Press', sets: 3, reps: 8 },
        { name: 'Pull-Ups', sets: 3, reps: 8 }
      ],
      advanced: [
        { name: 'Squats', sets: 4, reps: 6 },
        { name: 'Bench Press', sets: 4, reps: 6 },
        { name: 'Deadlifts', sets: 4, reps: 5 },
        { name: 'Overhead Press', sets: 4, reps: 6 },
        { name: 'Weighted Pull-Ups', sets: 4, reps: 6 },
        { name: 'Barbell Rows', sets: 3, reps: 8 },
        { name: 'Dips', sets: 3, reps: 10 }
      ]
    }
  },
  cardioHIIT: {
    name: 'HIIT Cardio',
    type: 'hiit',
    duration: { beginner: 20, intermediate: 25, advanced: 30 },
    rounds: { beginner: 4, intermediate: 6, advanced: 8 }
  },
  cardioSteady: {
    name: 'Steady State Cardio',
    type: 'cardio',
    cardioType: 'running',
    duration: { beginner: 20, intermediate: 30, advanced: 40 }
  },
  rest: {
    name: 'Rest Day',
    type: 'rest'
  },
  activeRecovery: {
    name: 'Active Recovery',
    type: 'yoga',
    duration: 30,
    exercises: [
      { name: 'Sun Salutations', sets: 3, reps: 5 },
      { name: 'Downward Dog', sets: 1, reps: 60 },
      { name: 'Pigeon Pose', sets: 2, reps: 30 },
      { name: 'Child\'s Pose', sets: 1, reps: 60 }
    ]
  },
  gentleYoga: {
    name: 'Gentle Yoga',
    type: 'yoga',
    duration: { beginner: 20, intermediate: 25, advanced: 30 },
    exercises: [
      { name: 'Cat-Cow Stretch', sets: 2, reps: 10 },
      { name: 'Child\'s Pose', sets: 1, reps: 60 },
      { name: 'Supine Twist', sets: 2, reps: 30 },
      { name: 'Legs Up Wall', sets: 1, reps: 120 }
    ]
  },
  lightCardio: {
    name: 'Light Walk',
    type: 'cardio',
    cardioType: 'walking',
    duration: { beginner: 15, intermediate: 20, advanced: 25 }
  }
};

// Weekly split templates
const SPLIT_TEMPLATES = {
  3: {
    build_muscle: ['fullBody', 'rest', 'fullBody', 'rest', 'fullBody', 'rest', 'rest'],
    lose_weight: ['fullBody', 'cardioHIIT', 'rest', 'fullBody', 'cardioSteady', 'fullBody', 'rest'],
    increase_strength: ['fullBody', 'rest', 'fullBody', 'rest', 'fullBody', 'rest', 'rest'],
    improve_endurance: ['cardioSteady', 'fullBody', 'rest', 'cardioHIIT', 'fullBody', 'cardioSteady', 'rest'],
    tone_body: ['fullBody', 'cardioHIIT', 'rest', 'fullBody', 'cardioSteady', 'fullBody', 'rest'],
    general_fitness: ['fullBody', 'cardioSteady', 'rest', 'fullBody', 'cardioHIIT', 'rest', 'activeRecovery']
  },
  4: {
    build_muscle: ['upper', 'lower', 'rest', 'upper', 'lower', 'rest', 'rest'],
    lose_weight: ['upper', 'cardioHIIT', 'lower', 'cardioSteady', 'upper', 'lower', 'rest'],
    increase_strength: ['upper', 'lower', 'rest', 'upper', 'lower', 'rest', 'rest'],
    improve_endurance: ['fullBody', 'cardioHIIT', 'cardioSteady', 'rest', 'fullBody', 'cardioHIIT', 'cardioSteady'],
    tone_body: ['upper', 'cardioHIIT', 'lower', 'cardioSteady', 'upper', 'lower', 'rest'],
    general_fitness: ['upper', 'cardioSteady', 'lower', 'rest', 'fullBody', 'cardioHIIT', 'activeRecovery']
  },
  5: {
    build_muscle: ['push', 'pull', 'legs', 'rest', 'upper', 'lower', 'rest'],
    lose_weight: ['push', 'cardioHIIT', 'pull', 'legs', 'cardioSteady', 'fullBody', 'rest'],
    increase_strength: ['push', 'pull', 'legs', 'rest', 'upper', 'lower', 'rest'],
    improve_endurance: ['fullBody', 'cardioHIIT', 'cardioSteady', 'fullBody', 'cardioHIIT', 'cardioSteady', 'rest'],
    tone_body: ['push', 'cardioHIIT', 'pull', 'legs', 'cardioSteady', 'fullBody', 'rest'],
    general_fitness: ['push', 'pull', 'legs', 'cardioHIIT', 'upper', 'cardioSteady', 'activeRecovery']
  },
  6: {
    build_muscle: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'rest'],
    lose_weight: ['push', 'cardioHIIT', 'pull', 'cardioSteady', 'legs', 'fullBody', 'rest'],
    increase_strength: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'rest'],
    improve_endurance: ['upper', 'cardioHIIT', 'lower', 'cardioSteady', 'fullBody', 'cardioHIIT', 'cardioSteady'],
    tone_body: ['push', 'cardioHIIT', 'pull', 'cardioSteady', 'legs', 'cardioHIIT', 'rest'],
    general_fitness: ['push', 'pull', 'legs', 'cardioHIIT', 'upper', 'cardioSteady', 'activeRecovery']
  }
};

// ==================== CYCLE PHASE CONFIGURATIONS ====================
const CYCLE_PHASES = {
  menstrual: {
    name: 'Menstrual',
    days: [1, 2, 3, 4, 5],
    color: '#FF6B9D',
    icon: '🌙',
    description: 'Rest & gentle movement',
    intensityMultiplier: 0.6,
    volumeMultiplier: 0.7,
    recommendations: {
      exercise: 'Focus on gentle movement, yoga, walking, and stretching. Listen to your body and rest if needed.',
      nutrition: 'Increase iron-rich foods (leafy greens, lentils), anti-inflammatory foods (ginger, turmeric), and stay hydrated.',
      recovery: 'Prioritize sleep, use heat therapy for cramps, and practice restorative activities.'
    },
    workoutSwaps: { hiit: 'gentleYoga', cardioHIIT: 'lightCardio' }
  },
  follicular: {
    name: 'Follicular',
    days: [6, 7, 8, 9, 10, 11, 12, 13, 14],
    color: '#4DFFB8',
    icon: '🌱',
    description: 'Build & push harder',
    intensityMultiplier: 1.1,
    volumeMultiplier: 1.1,
    recommendations: {
      exercise: 'Great time for strength training, HIIT, and trying new challenging workouts. Your body recovers faster now.',
      nutrition: 'Focus on lean proteins, fresh vegetables, and fermented foods to support rising estrogen.',
      recovery: 'You can push harder but still prioritize quality sleep and hydration.'
    },
    workoutSwaps: {}
  },
  ovulatory: {
    name: 'Ovulatory',
    days: [15, 16, 17],
    color: '#FFD54D',
    icon: '☀️',
    description: 'Peak performance',
    intensityMultiplier: 1.2,
    volumeMultiplier: 1.15,
    recommendations: {
      exercise: 'Peak energy! Go for PRs, high-intensity workouts, and group fitness. Coordination and strength are at their best.',
      nutrition: 'Lighter meals, fiber-rich foods, and cruciferous vegetables to support estrogen metabolism.',
      recovery: 'Channel high energy into workouts but watch for overtraining signs.'
    },
    workoutSwaps: {}
  },
  luteal: {
    name: 'Luteal',
    days: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28],
    color: '#B39DDB',
    icon: '🍂',
    description: 'Steady & sustainable',
    intensityMultiplier: 0.85,
    volumeMultiplier: 0.9,
    recommendations: {
      exercise: 'Moderate steady-state workouts work best. Reduce HIIT frequency, focus on strength maintenance.',
      nutrition: 'Complex carbs, magnesium-rich foods (dark chocolate, nuts), and B6 vitamins to combat PMS.',
      recovery: 'Prioritize stress management, gentle movement, and adequate rest as energy declines.'
    },
    workoutSwaps: { cardioHIIT: 'cardioSteady' }
  }
};

// Cycle helper functions
const getCyclePhase = (cycleDay, cycleLength = 28) => {
  const adjustedDay = Math.round((cycleDay / cycleLength) * 28);
  if (adjustedDay <= 5) return 'menstrual';
  if (adjustedDay <= 14) return 'follicular';
  if (adjustedDay <= 17) return 'ovulatory';
  return 'luteal';
};

const calculateCycleDay = (lastPeriodDate, cycleLength = 28) => {
  if (!lastPeriodDate) return 1;
  const diffDays = Math.ceil(Math.abs(new Date() - new Date(lastPeriodDate)) / (1000 * 60 * 60 * 24));
  return ((diffDays - 1) % cycleLength) + 1;
};

const MOOD_OPTIONS = [
  { value: 1, label: 'Exhausted', emoji: '😵' },
  { value: 2, label: 'Tired', emoji: '😓' },
  { value: 3, label: 'Okay', emoji: '😐' },
  { value: 4, label: 'Good', emoji: '😊' },
  { value: 5, label: 'Amazing', emoji: '🔥' }
];

const INTENSITY_OPTIONS = [
  { value: 1, label: 'Light' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'Challenging' },
  { value: 4, label: 'Intense' },
  { value: 5, label: 'Maximum' }
];

// Sample initial data with historical progress
const INITIAL_WORKOUTS = [
  // Today's actual workout
  {
    id: 0,
    type: 'weights',
    date: new Date().toISOString(),
    duration: 55,
    exercises: [
      { name: 'Leg Press', sets: 5, reps: 15, weight: 450, notes: 'Ladder: 20x270(warmup), 20x390, 15x450, 12x540, 10x630 lbs' },
      { name: 'Front Foot Elevated Lunges', sets: 4, reps: 10, weight: 30, notes: '10 each leg, 30lb dumbbells' },
      { name: 'Goblet Squat', sets: 4, reps: 12, weight: 50, notes: '50lb dumbbell' }
    ],
    cardioSegments: [
      { id: 1, type: 'warmup', cardioType: 'stairmaster', duration: 10, steps: 522, notes: '522 steps' },
      { id: 2, type: 'cooldown', cardioType: 'walking', duration: 10, distance: 0.5, notes: '0.5 mile on treadmill' }
    ],
    mood: 4,
    intensity: 4,
    notes: 'Great lower body session! Leg press ladder felt strong.',
    wasCustomWorkout: true,
    originalPlanWorkout: 'Push Day'
  },
  // Recent workouts
  {
    id: 1,
    type: 'weights',
    date: new Date(Date.now() - 86400000).toISOString(),
    duration: 50,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 8, weight: 75 },
      { name: 'Squats', sets: 4, reps: 10, weight: 100 },
      { name: 'Deadlift', sets: 3, reps: 6, weight: 130 }
    ],
    mood: 5,
    intensity: 4,
    notes: 'New PR on bench press! Finally hit 75kg!'
  },
  {
    id: 2,
    type: 'cardio',
    cardioType: 'running',
    date: new Date(Date.now() - 172800000).toISOString(),
    duration: 35,
    distance: 6.1,
    heartRate: 148,
    mood: 5,
    intensity: 3,
    notes: 'Morning run, felt strong'
  },
  {
    id: 3,
    type: 'pilates',
    date: new Date(Date.now() - 259200000).toISOString(),
    duration: 50,
    exercises: [
      { name: 'The Hundred', sets: 1, reps: 100 },
      { name: 'Roll Up', sets: 3, reps: 10 },
      { name: 'Leg Circles', sets: 2, reps: 10 }
    ],
    mood: 4,
    intensity: 2,
    notes: 'Focus on core stability'
  },
  // Historical data - 1 week ago
  {
    id: 4,
    type: 'weights',
    date: new Date(Date.now() - 7 * 86400000).toISOString(),
    duration: 45,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 8, weight: 72.5 },
      { name: 'Squats', sets: 4, reps: 10, weight: 95 },
      { name: 'Deadlift', sets: 3, reps: 6, weight: 125 }
    ],
    mood: 4,
    intensity: 4,
    notes: 'Good session, increasing weights'
  },
  // 2 weeks ago
  {
    id: 5,
    type: 'weights',
    date: new Date(Date.now() - 14 * 86400000).toISOString(),
    duration: 45,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 8, weight: 70 },
      { name: 'Squats', sets: 4, reps: 10, weight: 92.5 },
      { name: 'Deadlift', sets: 3, reps: 6, weight: 120 },
      { name: 'Overhead Press', sets: 3, reps: 10, weight: 40 }
    ],
    mood: 4,
    intensity: 3,
    notes: 'Steady progress'
  },
  {
    id: 6,
    type: 'cardio',
    cardioType: 'cycling',
    date: new Date(Date.now() - 16 * 86400000).toISOString(),
    duration: 30,
    distance: 5.5,
    heartRate: 150,
    mood: 4,
    intensity: 3,
    notes: 'Evening cycling session'
  },
  // 3 weeks ago
  {
    id: 7,
    type: 'weights',
    date: new Date(Date.now() - 21 * 86400000).toISOString(),
    duration: 45,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 10, weight: 67.5 },
      { name: 'Squats', sets: 4, reps: 10, weight: 90 },
      { name: 'Deadlift', sets: 3, reps: 8, weight: 115 }
    ],
    mood: 3,
    intensity: 3,
    notes: 'Felt a bit tired today'
  },
  // 4 weeks ago
  {
    id: 8,
    type: 'weights',
    date: new Date(Date.now() - 28 * 86400000).toISOString(),
    duration: 45,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 10, weight: 65 },
      { name: 'Squats', sets: 4, reps: 12, weight: 85 },
      { name: 'Deadlift', sets: 3, reps: 8, weight: 110 },
      { name: 'Overhead Press', sets: 3, reps: 10, weight: 35 }
    ],
    mood: 4,
    intensity: 3,
    notes: 'Back to routine after rest week'
  },
  // 6 weeks ago
  {
    id: 9,
    type: 'weights',
    date: new Date(Date.now() - 42 * 86400000).toISOString(),
    duration: 40,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 10, weight: 62.5 },
      { name: 'Squats', sets: 4, reps: 12, weight: 82.5 },
      { name: 'Deadlift', sets: 3, reps: 8, weight: 105 }
    ],
    mood: 4,
    intensity: 3,
    notes: 'Form improvements'
  },
  {
    id: 10,
    type: 'cardio',
    cardioType: 'rowing',
    date: new Date(Date.now() - 44 * 86400000).toISOString(),
    duration: 28,
    distance: 5.0,
    heartRate: 152,
    mood: 3,
    intensity: 3,
    notes: 'Rowing machine, steady state'
  },
  // 8 weeks ago
  {
    id: 11,
    type: 'weights',
    date: new Date(Date.now() - 56 * 86400000).toISOString(),
    duration: 40,
    exercises: [
      { name: 'Bench Press', sets: 4, reps: 10, weight: 60 },
      { name: 'Squats', sets: 4, reps: 12, weight: 80 },
      { name: 'Deadlift', sets: 3, reps: 8, weight: 100 },
      { name: 'Overhead Press', sets: 3, reps: 10, weight: 32.5 }
    ],
    mood: 4,
    intensity: 3,
    notes: 'Starting fresh program'
  },
  // 10 weeks ago
  {
    id: 12,
    type: 'weights',
    date: new Date(Date.now() - 70 * 86400000).toISOString(),
    duration: 35,
    exercises: [
      { name: 'Bench Press', sets: 3, reps: 10, weight: 55 },
      { name: 'Squats', sets: 3, reps: 12, weight: 75 },
      { name: 'Deadlift', sets: 3, reps: 10, weight: 90 }
    ],
    mood: 3,
    intensity: 2,
    notes: 'Getting back into it'
  },
  {
    id: 13,
    type: 'cardio',
    cardioType: 'walking',
    date: new Date(Date.now() - 72 * 86400000).toISOString(),
    duration: 25,
    distance: 4.2,
    heartRate: 155,
    mood: 3,
    intensity: 2,
    notes: 'First walk in a while, getting back into it'
  }
];

export default function FitnessTracker() {
  // ==================== INITIALIZATION FROM STORAGE ====================
  const initializeFromStorage = () => {
    const currentUserId = getCurrentUserFromStorage();
    if (currentUserId) {
      const users = getUsersFromStorage();
      const user = users.find(u => u.id === currentUserId);
      if (user) {
        const userData = getUserDataFromStorage(currentUserId);
        return {
          isLoggedIn: true,
          user: user,
          userData: userData || getDefaultUserData()
        };
      }
    }
    return {
      isLoggedIn: false,
      user: null,
      userData: null
    };
  };

  const getDefaultUserData = () => ({
    workouts: [],
    workoutPlans: [],
    activePlan: null,
    activeMealPlan: null
  });

  const getDefaultProfile = () => ({
    id: null,
    name: '',
    email: '',
    avatar: '💪',
    gender: '',
    birthday: '',
    height: { feet: '', inches: '' },
    heightUnit: 'imperial',
    currentWeight: '',
    goalWeight: '',
    weightUnit: 'lbs',
    weightHistory: [],
    measurements: {
      chest: '',
      waist: '',
      hips: '',
      thighs: '',
      arms: '',
      neck: '',
      unit: 'in'
    },
    measurementHistory: [],
    primaryGoal: 'general_fitness',
    secondaryGoals: [],
    targetDate: '',
    weeklyWorkoutTarget: 4,
    activityLevel: 'moderate',
    cycleTracking: {
      status: 'not_tracking',
      cycleLength: 28,
      lastPeriodDate: '',
      periodLength: 5
    },
    notes: '',
    injuries: '',
    preferences: {
      notifications: true,
      darkMode: true,
      units: 'imperial'
    },
    createdAt: null,
    lastLogin: null
  });

  // Initialize state from storage
  const initialState = initializeFromStorage();
  
  // Authentication & User State
  const [isLoggedIn, setIsLoggedIn] = useState(initialState.isLoggedIn);
  const [showLogin, setShowLogin] = useState(!initialState.isLoggedIn);
  const [showSignup, setShowSignup] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [signupForm, setSignupForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  
  // User Profile - initialized from storage if available
  const [userProfile, setUserProfile] = useState(
    initialState.user ? { ...getDefaultProfile(), ...initialState.user } : getDefaultProfile()
  );

  const [showProfile, setShowProfile] = useState(false);
  const [profileTab, setProfileTab] = useState('info'); // info, measurements, goals, notes
  const [showWeightLog, setShowWeightLog] = useState(false);
  const [newWeight, setNewWeight] = useState({ weight: '', date: new Date().toISOString().split('T')[0], notes: '' });
  const [showMeasurementLog, setShowMeasurementLog] = useState(false);
  const [newMeasurements, setNewMeasurements] = useState({
    date: new Date().toISOString().split('T')[0],
    chest: '', waist: '', hips: '', thighs: '', arms: '', neck: '', notes: ''
  });

  // Demo user for quick login
  const DEMO_USER = {
    id: 1,
    name: 'Demo User',
    email: 'demo@musclegang.com',
    password: 'demo123',
    avatar: '💪',
    gender: 'female',
    birthday: '1992-05-15',
    height: { feet: '5', inches: '6' },
    heightUnit: 'imperial',
    currentWeight: '145',
    goalWeight: '135',
    weightUnit: 'lbs',
    weightHistory: [
      { date: new Date(Date.now() - 30 * 86400000).toISOString(), weight: 150, notes: 'Starting weight' },
      { date: new Date(Date.now() - 21 * 86400000).toISOString(), weight: 148, notes: '' },
      { date: new Date(Date.now() - 14 * 86400000).toISOString(), weight: 147, notes: 'Feeling good!' },
      { date: new Date(Date.now() - 7 * 86400000).toISOString(), weight: 146, notes: '' },
      { date: new Date().toISOString(), weight: 145, notes: 'On track!' }
    ],
    measurements: { chest: '36', waist: '28', hips: '38', thighs: '22', arms: '12', neck: '13', unit: 'in' },
    measurementHistory: [
      { date: new Date(Date.now() - 30 * 86400000).toISOString(), chest: '37', waist: '30', hips: '39', thighs: '23', arms: '12', neck: '13.5', notes: 'Starting' },
      { date: new Date().toISOString(), chest: '36', waist: '28', hips: '38', thighs: '22', arms: '12', neck: '13', notes: 'Progress!' }
    ],
    primaryGoal: 'tone_body',
    secondaryGoals: ['lose_weight', 'improve_endurance'],
    targetDate: new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0],
    weeklyWorkoutTarget: 5,
    activityLevel: 'active',
    cycleTracking: { 
      status: 'tracking', 
      cycleLength: 28, 
      lastPeriodDate: new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0],
      periodLength: 5
    },
    notes: 'Focus on lower body strength and cardio endurance. Avoid heavy overhead pressing due to shoulder sensitivity.',
    injuries: 'Minor left shoulder impingement - avoid overhead movements with heavy weight',
    preferences: { notifications: true, darkMode: true, units: 'imperial' },
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
    lastLogin: new Date().toISOString()
  };

  // Calculate age from birthday
  const calculateAge = (birthday) => {
    if (!birthday) return null;
    const today = new Date();
    const birthDate = new Date(birthday);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  // Login handler - now checks localStorage for existing users
  const handleLogin = (e) => {
    e?.preventDefault();
    const users = getUsersFromStorage();
    
    // Check for existing user
    const existingUser = users.find(u => u.email.toLowerCase() === loginForm.email.toLowerCase());
    
    // Demo login check
    if (loginForm.email === DEMO_USER.email && loginForm.password === DEMO_USER.password) {
      // Check if demo user exists in storage
      let demoUser = users.find(u => u.email === DEMO_USER.email);
      if (!demoUser) {
        // Create demo user in storage
        demoUser = { ...DEMO_USER, id: Date.now(), password: DEMO_USER.password };
        const updatedUsers = [...users, demoUser];
        saveUsersToStorage(updatedUsers);
        // Save demo data
        saveUserDataToStorage(demoUser.id, {
          workouts: INITIAL_WORKOUTS,
          workoutPlans: [],
          activePlan: null,
          activeMealPlan: null
        });
      }
      setUserProfile(demoUser);
      setCurrentUserInStorage(demoUser.id);
      // Load demo user data
      const userData = getUserDataFromStorage(demoUser.id);
      if (userData) {
        setWorkouts(userData.workouts || INITIAL_WORKOUTS);
        setWorkoutPlans(userData.workoutPlans || []);
        setActivePlan(userData.activePlan || null);
        setActiveMealPlan(userData.activeMealPlan || null);
      }
      setIsLoggedIn(true);
      setShowLogin(false);
      setLoginForm({ email: '', password: '' });
    } else if (existingUser) {
      // Login existing user
      if (existingUser.password === loginForm.password) {
        // Update last login
        const updatedUser = { ...existingUser, lastLogin: new Date().toISOString() };
        const updatedUsers = users.map(u => u.id === existingUser.id ? updatedUser : u);
        saveUsersToStorage(updatedUsers);
        
        setUserProfile(updatedUser);
        setCurrentUserInStorage(updatedUser.id);
        
        // Load user data
        const userData = getUserDataFromStorage(updatedUser.id);
        if (userData) {
          setWorkouts(userData.workouts || []);
          setWorkoutPlans(userData.workoutPlans || []);
          setActivePlan(userData.activePlan || null);
          setActiveMealPlan(userData.activeMealPlan || null);
        }
        setIsLoggedIn(true);
        setShowLogin(false);
        setLoginForm({ email: '', password: '' });
      } else {
        alert('Incorrect password');
      }
    } else if (loginForm.email && loginForm.password) {
      alert('No account found with this email. Please sign up.');
    }
  };

  // Signup handler - creates new user in localStorage
  const handleSignup = (e) => {
    e?.preventDefault();
    if (signupForm.password !== signupForm.confirmPassword) {
      alert('Passwords do not match');
      return;
    }
    
    const users = getUsersFromStorage();
    
    // Check if email already exists
    if (users.find(u => u.email.toLowerCase() === signupForm.email.toLowerCase())) {
      alert('An account with this email already exists. Please log in.');
      return;
    }
    
    if (signupForm.name && signupForm.email && signupForm.password) {
      const newUserId = Date.now();
      const newUser = {
        ...getDefaultProfile(),
        id: newUserId,
        name: signupForm.name,
        email: signupForm.email,
        password: signupForm.password, // In production, this should be hashed
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      };
      
      // Save user to users list
      const updatedUsers = [...users, newUser];
      saveUsersToStorage(updatedUsers);
      
      // Initialize empty user data
      saveUserDataToStorage(newUserId, {
        workouts: [],
        workoutPlans: [],
        activePlan: null,
        activeMealPlan: null
      });
      
      setUserProfile(newUser);
      setCurrentUserInStorage(newUserId);
      setWorkouts([]);
      setWorkoutPlans([]);
      setActivePlan(null);
      setActiveMealPlan(null);
      setIsLoggedIn(true);
      setShowSignup(false);
      setShowLogin(false);
      setSignupForm({ name: '', email: '', password: '', confirmPassword: '' });
    }
  };

  // Logout handler - clears current user session
  const handleLogout = () => {
    // Save current user data before logging out
    if (userProfile.id) {
      saveUserDataToStorage(userProfile.id, {
        workouts,
        workoutPlans,
        activePlan,
        activeMealPlan
      });
      // Save profile updates
      const users = getUsersFromStorage();
      const updatedUsers = users.map(u => u.id === userProfile.id ? userProfile : u);
      saveUsersToStorage(updatedUsers);
    }
    
    setCurrentUserInStorage(null);
    setIsLoggedIn(false);
    setShowLogin(true);
    setLoginForm({ email: '', password: '' });
    setUserProfile(getDefaultProfile());
    setWorkouts([]);
    setWorkoutPlans([]);
    setActivePlan(null);
    setActiveMealPlan(null);
  };

  // Log weight
  const logWeight = () => {
    if (!newWeight.weight) return;
    const entry = {
      date: new Date(newWeight.date).toISOString(),
      weight: parseFloat(newWeight.weight),
      notes: newWeight.notes
    };
    setUserProfile(prev => ({
      ...prev,
      currentWeight: newWeight.weight,
      weightHistory: [...prev.weightHistory, entry].sort((a, b) => new Date(a.date) - new Date(b.date))
    }));
    setNewWeight({ weight: '', date: new Date().toISOString().split('T')[0], notes: '' });
    setShowWeightLog(false);
  };

  // Log measurements
  const logMeasurements = () => {
    const entry = {
      date: new Date(newMeasurements.date).toISOString(),
      ...newMeasurements
    };
    setUserProfile(prev => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        chest: newMeasurements.chest || prev.measurements.chest,
        waist: newMeasurements.waist || prev.measurements.waist,
        hips: newMeasurements.hips || prev.measurements.hips,
        thighs: newMeasurements.thighs || prev.measurements.thighs,
        arms: newMeasurements.arms || prev.measurements.arms,
        neck: newMeasurements.neck || prev.measurements.neck
      },
      measurementHistory: [...prev.measurementHistory, entry].sort((a, b) => new Date(a.date) - new Date(b.date))
    }));
    setNewMeasurements({ date: new Date().toISOString().split('T')[0], chest: '', waist: '', hips: '', thighs: '', arms: '', neck: '', notes: '' });
    setShowMeasurementLog(false);
  };

  const [workouts, setWorkouts] = useState(
    initialState.userData?.workouts || []
  );
  const [activeView, setActiveView] = useState('dashboard');
  const [selectedWorkout, setSelectedWorkout] = useState(null);
  const [showNewWorkout, setShowNewWorkout] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [progressTimeRange, setProgressTimeRange] = useState('all');
  
  // Workout Plan State - initialized from storage
  const [workoutPlans, setWorkoutPlans] = useState(
    initialState.userData?.workoutPlans || []
  );
  const [activePlan, setActivePlan] = useState(
    initialState.userData?.activePlan || null
  );
  const [showPlanGenerator, setShowPlanGenerator] = useState(false);
  const [selectedPlanWeek, setSelectedPlanWeek] = useState(1);
  const [selectedPlanDay, setSelectedPlanDay] = useState(null);
  const [showCustomWorkoutForPlan, setShowCustomWorkoutForPlan] = useState(false);
  const [customWorkoutForPlan, setCustomWorkoutForPlan] = useState(null);
  
  // Meal Plan State - initialized from storage
  const [showMealPlanSetup, setShowMealPlanSetup] = useState(false);
  const [activeMealPlan, setActiveMealPlan] = useState(
    initialState.userData?.activeMealPlan || null
  );
  const [mealPlanConfig, setMealPlanConfig] = useState({
    dietType: null,
    goal: null,
    duration: null,
    mealsPerDay: 3,
    snacksPerDay: 1,
    recipeDetail: 'simple',
    useFavorites: false,
    allergies: [],
    conditions: [],
    otherRestriction: '',
    customMacros: { protein: '', carbs: '', fat: '' }
  });

  // Auto-save user data whenever important state changes
  useEffect(() => {
    if (isLoggedIn && userProfile.id) {
      const saveTimer = setTimeout(() => {
        // Save user data
        saveUserDataToStorage(userProfile.id, {
          workouts,
          workoutPlans,
          activePlan,
          activeMealPlan
        });
        // Save profile updates
        const users = getUsersFromStorage();
        const updatedUsers = users.map(u => u.id === userProfile.id ? userProfile : u);
        saveUsersToStorage(updatedUsers);
      }, 1000); // Debounce saves by 1 second
      
      return () => clearTimeout(saveTimer);
    }
  }, [isLoggedIn, userProfile, workouts, workoutPlans, activePlan, activeMealPlan]);

  // Meal plan options
  const DIET_OPTIONS = [
    { id: 'omnivore', label: 'Omnivore', icon: '🍖' },
    { id: 'vegetarian', label: 'Vegetarian', icon: '🥬' },
    { id: 'vegan', label: 'Vegan', icon: '🌱' },
    { id: 'pescatarian', label: 'Pescatarian', icon: '🐟' },
    { id: 'keto', label: 'Keto', icon: '🥑' },
    { id: 'paleo', label: 'Paleo', icon: '🦴' },
    { id: 'mediterranean', label: 'Mediterranean', icon: '🫒' }
  ];

  const MEAL_GOAL_OPTIONS = [
    { id: 'weight_loss', label: 'Weight Loss', icon: '📉' },
    { id: 'muscle_gain', label: 'Muscle Gain', icon: '💪' },
    { id: 'maintenance', label: 'Maintenance', icon: '⚖️' },
    { id: 'energy', label: 'Improve Energy', icon: '⚡' },
    { id: 'health', label: 'General Health', icon: '❤️' }
  ];

  const DURATION_OPTIONS = [
    { id: '1_day', label: '1 Day', days: 1 },
    { id: '3_days', label: '3 Days', days: 3 },
    { id: '1_week', label: '1 Week', days: 7 },
    { id: '2_weeks', label: '2 Weeks', days: 14 }
  ];

  const ALLERGY_OPTIONS = [
    { id: 'gluten', label: 'Gluten' },
    { id: 'dairy', label: 'Dairy' },
    { id: 'eggs', label: 'Eggs' },
    { id: 'nuts', label: 'Tree Nuts' },
    { id: 'peanuts', label: 'Peanuts' },
    { id: 'soy', label: 'Soy' },
    { id: 'shellfish', label: 'Shellfish' },
    { id: 'fish', label: 'Fish' },
    { id: 'sesame', label: 'Sesame' }
  ];

  const CONDITION_OPTIONS = [
    { id: 'diabetes', label: 'Diabetes', note: 'Low glycemic foods' },
    { id: 'pcos', label: 'PCOS', note: 'Low GI, anti-inflammatory' },
    { id: 'endometriosis', label: 'Endometriosis', note: 'Anti-inflammatory' },
    { id: 'ibs', label: 'IBS', note: 'Low FODMAP options' },
    { id: 'celiac', label: 'Celiac Disease', note: 'Strict gluten-free' },
    { id: 'hypothyroid', label: 'Hypothyroidism', note: 'Thyroid-supportive' },
    { id: 'high_cholesterol', label: 'High Cholesterol', note: 'Heart-healthy fats' },
    { id: 'high_blood_pressure', label: 'High BP', note: 'Low sodium' },
    { id: 'anemia', label: 'Anemia', note: 'Iron-rich foods' },
    { id: 'gerd', label: 'GERD', note: 'Avoid triggers' }
  ];

  // Toggle functions for meal plan
  const toggleAllergy = (allergyId) => {
    setMealPlanConfig(prev => ({
      ...prev,
      allergies: prev.allergies.includes(allergyId)
        ? prev.allergies.filter(a => a !== allergyId)
        : [...prev.allergies, allergyId]
    }));
  };

  const toggleCondition = (conditionId) => {
    setMealPlanConfig(prev => ({
      ...prev,
      conditions: prev.conditions.includes(conditionId)
        ? prev.conditions.filter(c => c !== conditionId)
        : [...prev.conditions, conditionId]
    }));
  };

  // Generate meal plan with calculated macros
  const generateMealPlan = () => {
    // Calculate macros using the macro calculator
    const age = calculateAge(userProfile.birthday) || 30;
    const baseMacroData = calculateRecommendedMacros({
      weightLbs: userProfile.weightUnit === 'lbs' ? parseFloat(userProfile.currentWeight) : null,
      weightKg: userProfile.weightUnit === 'kg' ? parseFloat(userProfile.currentWeight) : null,
      heightFeet: parseFloat(userProfile.height?.feet) || 5,
      heightInches: parseFloat(userProfile.height?.inches) || 6,
      age,
      gender: userProfile.gender || 'female',
      activityLevel: userProfile.activityLevel || 'moderate',
      goal: mealPlanConfig.goal,
      dietType: mealPlanConfig.dietType,
      customMacros: (mealPlanConfig.customMacros.protein || mealPlanConfig.customMacros.carbs || mealPlanConfig.customMacros.fat)
        ? mealPlanConfig.customMacros
        : null
    });

    // Apply cycle phase adjustments if tracking
    const phaseToUse = cycleTrackingEnabled ? currentPhase : 'not_tracking';
    const phaseNutrition = getPhaseNutrition(phaseToUse);
    const adjustedMacros = applyPhaseAdjustments(baseMacroData.macros, phaseToUse);
    
    // Create final macro data with adjustments
    const macroData = {
      ...baseMacroData,
      baseMacros: baseMacroData.macros, // Store original
      macros: adjustedMacros,
      targetCalories: adjustedMacros.calories || baseMacroData.targetCalories,
      phaseAdjustments: phaseNutrition.macroAdjustments,
      phaseSummary: getPhaseSummary(phaseToUse)
    };

    // Distribute across meals and snacks using adjusted macros
    const distribution = distributeMacros(adjustedMacros, mealPlanConfig.mealsPerDay, mealPlanConfig.snacksPerDay);

    // Phase-specific meal names
    const phaseMealNames = {
      menstrual: {
        breakfast: ['Iron-Rich Oatmeal', 'Spinach & Eggs', 'Warm Quinoa Bowl', 'Beef & Veggie Hash'],
        lunch: ['Lentil Soup', 'Spinach Salad with Salmon', 'Beef Stir Fry', 'Iron-Boost Bowl'],
        dinner: ['Salmon & Dark Greens', 'Beef & Root Vegetables', 'Warming Curry', 'Steak & Spinach']
      },
      follicular: {
        breakfast: ['Fresh Veggie Omelette', 'Yogurt Parfait', 'Avocado Toast', 'Energizing Smoothie Bowl'],
        lunch: ['Rainbow Buddha Bowl', 'Fresh Spring Salad', 'Poke Bowl', 'Grain Bowl'],
        dinner: ['Grilled Fish & Salad', 'Veggie Stir Fry', 'Light Pasta Primavera', 'Fresh Tacos']
      },
      ovulatory: {
        breakfast: ['Berry Smoothie Bowl', 'Light Egg White Omelette', 'Fresh Fruit & Yogurt', 'Quinoa Breakfast Bowl'],
        lunch: ['Raw Veggie Wrap', 'Light Grain Salad', 'Fresh Poke Bowl', 'Cucumber Salad'],
        dinner: ['Grilled Fish & Veggies', 'Light Stir Fry', 'Zucchini Noodles', 'Fresh Summer Bowl']
      },
      luteal: {
        breakfast: ['Warming Oatmeal', 'Sweet Potato Hash', 'Banana Pancakes', 'Comfort Bowl'],
        lunch: ['Root Veggie Soup', 'Warm Grain Bowl', 'Turkey & Sweet Potato', 'Cozy Curry'],
        dinner: ['Roasted Chicken & Roots', 'Warming Stew', 'Salmon & Brown Rice', 'Comfort Curry']
      }
    };

    // Standard meal names based on diet type
    const standardMealNames = {
      breakfast: {
        omnivore: ['Eggs & Avocado Toast', 'Protein Oatmeal Bowl', 'Greek Yogurt Parfait', 'Breakfast Burrito'],
        vegetarian: ['Veggie Omelette', 'Overnight Oats', 'Smoothie Bowl', 'Avocado Toast'],
        vegan: ['Tofu Scramble', 'Chia Pudding', 'Green Smoothie Bowl', 'Banana Oat Pancakes'],
        keto: ['Bacon & Eggs', 'Keto Smoothie', 'Avocado Egg Cups', 'Cream Cheese Pancakes'],
        paleo: ['Sweet Potato Hash', 'Paleo Pancakes', 'Egg Muffins', 'Fruit & Nuts'],
        pescatarian: ['Smoked Salmon Eggs', 'Protein Oatmeal', 'Tuna Toast', 'Shrimp Omelette'],
        mediterranean: ['Greek Yogurt & Honey', 'Shakshuka', 'Feta Omelette', 'Fig Toast']
      },
      lunch: {
        omnivore: ['Grilled Chicken Salad', 'Turkey Wrap', 'Beef Stir Fry', 'Chicken Rice Bowl'],
        vegetarian: ['Quinoa Buddha Bowl', 'Veggie Wrap', 'Caprese Salad', 'Lentil Soup'],
        vegan: ['Chickpea Salad', 'Veggie Stir Fry', 'Black Bean Bowl', 'Falafel Wrap'],
        keto: ['Cobb Salad', 'Lettuce Wraps', 'Cauliflower Rice Bowl', 'Bunless Burger'],
        paleo: ['Grilled Steak Salad', 'Lettuce Tacos', 'Zucchini Noodles', 'Sweet Potato Bowl'],
        pescatarian: ['Tuna Salad', 'Shrimp Stir Fry', 'Salmon Bowl', 'Crab Cakes'],
        mediterranean: ['Greek Salad', 'Hummus Plate', 'Grilled Fish', 'Mezze Platter']
      },
      dinner: {
        omnivore: ['Salmon & Vegetables', 'Steak & Sweet Potato', 'Chicken Stir Fry', 'Pork Tenderloin'],
        vegetarian: ['Veggie Curry', 'Stuffed Peppers', 'Mushroom Risotto', 'Eggplant Parmesan'],
        vegan: ['Thai Curry', 'Stuffed Squash', 'Bean Chili', 'Cauliflower Steak'],
        keto: ['Ribeye & Asparagus', 'Salmon & Greens', 'Chicken Alfredo', 'Pork Chops'],
        paleo: ['Grilled Salmon', 'Roast Chicken', 'Lamb Chops', 'Bison Burger'],
        pescatarian: ['Grilled Mahi Mahi', 'Shrimp Scampi', 'Baked Cod', 'Seafood Paella'],
        mediterranean: ['Grilled Sea Bass', 'Lamb Kofta', 'Chicken Souvlaki', 'Moussaka']
      }
    };

    const snackNames = {
      omnivore: ['Greek Yogurt & Berries', 'Almonds & Cheese', 'Hard Boiled Eggs', 'Protein Bar'],
      vegetarian: ['Hummus & Veggies', 'Cheese & Crackers', 'Trail Mix', 'Apple & PB'],
      vegan: ['Fruit & Nuts', 'Veggie Sticks & Hummus', 'Energy Balls', 'Edamame'],
      keto: ['Cheese Crisps', 'Olives & Nuts', 'Pork Rinds', 'Fat Bombs'],
      paleo: ['Fruit & Nuts', 'Veggie Sticks', 'Beef Jerky', 'Coconut Chips'],
      pescatarian: ['Tuna & Crackers', 'Shrimp Cocktail', 'Smoked Salmon', 'Greek Yogurt'],
      mediterranean: ['Olives & Feta', 'Dates & Almonds', 'Tzatziki & Pita', 'Fresh Fruit']
    };

    // Phase-specific snacks
    const phaseSnacks = {
      menstrual: ['Dark Chocolate & Almonds', 'Pumpkin Seeds', 'Iron-Rich Trail Mix', 'Warm Cocoa'],
      follicular: ['Fresh Fruit', 'Yogurt & Berries', 'Veggie Sticks', 'Smoothie'],
      ovulatory: ['Fresh Berries', 'Light Fruit Salad', 'Cucumber & Hummus', 'Seeds Mix'],
      luteal: ['Banana & Nut Butter', 'Dark Chocolate', 'Warm Oat Bites', 'Sweet Potato Chips']
    };

    const diet = mealPlanConfig.dietType || 'omnivore';
    const mealTypes = ['breakfast', 'lunch', 'dinner', 'breakfast', 'lunch'];

    // Use phase-specific meals if cycle tracking, otherwise standard
    const getMealName = (mealType, dayIndex, mealIndex) => {
      if (cycleTrackingEnabled && phaseToUse && phaseMealNames[phaseToUse]) {
        const phaseNames = phaseMealNames[phaseToUse][mealType];
        if (phaseNames) {
          return phaseNames[(dayIndex + mealIndex) % phaseNames.length];
        }
      }
      const names = standardMealNames[mealType][diet] || standardMealNames[mealType].omnivore;
      return names[(dayIndex + mealIndex) % names.length];
    };

    const getSnackName = (dayIndex, snackIndex) => {
      if (cycleTrackingEnabled && phaseToUse && phaseSnacks[phaseToUse]) {
        return phaseSnacks[phaseToUse][(dayIndex + snackIndex) % phaseSnacks[phaseToUse].length];
      }
      const names = snackNames[diet] || snackNames.omnivore;
      return names[(dayIndex + snackIndex) % names.length];
    };

    const plan = {
      id: Date.now(),
      createdAt: new Date().toISOString(),
      config: { ...mealPlanConfig },
      cyclePhase: phaseToUse,
      cycleTrackingEnabled,
      phaseNutrition: cycleTrackingEnabled ? phaseNutrition : null,
      macroData,
      distribution,
      userStats: {
        height: userProfile.height,
        weight: userProfile.currentWeight,
        weightUnit: userProfile.weightUnit,
        age,
        activityLevel: userProfile.activityLevel
      },
      days: Array.from({ length: DURATION_OPTIONS.find(d => d.id === mealPlanConfig.duration)?.days || 1 }, (_, dayIndex) => ({
        date: new Date(Date.now() + dayIndex * 86400000).toISOString(),
        meals: Array.from({ length: mealPlanConfig.mealsPerDay }, (_, mealIndex) => {
          const mealType = mealTypes[mealIndex] || 'dinner';
          return {
            type: mealType,
            name: getMealName(mealType, dayIndex, mealIndex),
            calories: distribution.perMeal.calories,
            protein: distribution.perMeal.protein,
            carbs: distribution.perMeal.carbs,
            fat: distribution.perMeal.fat
          };
        }),
        snacks: Array.from({ length: mealPlanConfig.snacksPerDay }, (_, snackIndex) => {
          return {
            name: getSnackName(dayIndex, snackIndex),
            calories: distribution.perSnack?.calories || 0,
            protein: distribution.perSnack?.protein || 0,
            carbs: distribution.perSnack?.carbs || 0,
            fat: distribution.perSnack?.fat || 0
          };
        })
      }))
    };
    setActiveMealPlan(plan);
    setShowMealPlanSetup(false);
  };
  
  // Cycle Tracking - derived from user profile (single source of truth)
  const cycleTrackingEnabled = userProfile.cycleTracking?.status === 'tracking';
  const cycleConfig = {
    cycleLength: userProfile.cycleTracking?.cycleLength || 28,
    lastPeriodDate: userProfile.cycleTracking?.lastPeriodDate || '',
    periodLength: userProfile.cycleTracking?.periodLength || 5
  };
  
  // Helper to update cycle tracking in profile
  const updateCycleTracking = (updates) => {
    setUserProfile(prev => ({
      ...prev,
      cycleTracking: {
        ...prev.cycleTracking,
        ...updates
      }
    }));
  };
  
  const [planConfig, setPlanConfig] = useState({
    goal: 'build_muscle',
    experienceLevel: 'intermediate',
    daysPerWeek: 4,
    startDate: new Date().toISOString().split('T')[0],
    notes: ''
  });
  
  const [newWorkout, setNewWorkout] = useState({
    type: 'cardio',
    cardioType: 'running',
    date: new Date().toISOString().split('T')[0],
    duration: 30,
    mood: 3,
    intensity: 3,
    notes: '',
    exercises: [],
    cardioSegments: [],
    distance: '',
    heartRate: '',
    laps: '',
    rounds: ''
  });
  const [newExercise, setNewExercise] = useState({ name: '', sets: 3, reps: 10, weight: '', notes: '' });
  const [newCardioSegment, setNewCardioSegment] = useState({ type: 'warmup', cardioType: 'walking', duration: 10, distance: '', steps: '', notes: '' });

  // Calculate stats
  const stats = {
    totalWorkouts: workouts.length,
    totalDuration: workouts.reduce((sum, w) => sum + (w.duration || 0), 0),
    avgMood: workouts.length ? (workouts.reduce((sum, w) => sum + w.mood, 0) / workouts.length).toFixed(1) : 0,
    thisWeek: workouts.filter(w => {
      const workoutDate = new Date(w.date);
      const weekAgo = new Date(Date.now() - 7 * 86400000);
      return workoutDate >= weekAgo;
    }).length
  };

  // Get all unique exercises from workouts
  const allExercises = useMemo(() => {
    const exerciseMap = new Map();
    workouts.forEach(workout => {
      if (workout.exercises) {
        workout.exercises.forEach(ex => {
          if (ex.weight) {
            const key = ex.name.toLowerCase();
            if (!exerciseMap.has(key)) {
              exerciseMap.set(key, ex.name);
            }
          }
        });
      }
    });
    return Array.from(exerciseMap.values()).sort();
  }, [workouts]);

  // Get progress data for selected exercise
  const exerciseProgressData = useMemo(() => {
    if (!selectedExercise) return [];
    
    const data = [];
    const exerciseLower = selectedExercise.toLowerCase();
    
    workouts
      .filter(w => w.exercises)
      .forEach(workout => {
        workout.exercises.forEach(ex => {
          if (ex.name.toLowerCase() === exerciseLower && ex.weight) {
            data.push({
              date: new Date(workout.date),
              dateStr: new Date(workout.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
              weight: ex.weight,
              sets: ex.sets,
              reps: ex.reps,
              volume: ex.sets * ex.reps * ex.weight,
              workoutId: workout.id
            });
          }
        });
      });
    
    // Filter by time range
    let filteredData = data;
    if (progressTimeRange !== 'all') {
      const daysMap = { '30': 30, '60': 60, '90': 90 };
      const days = daysMap[progressTimeRange];
      const cutoff = new Date(Date.now() - days * 86400000);
      filteredData = data.filter(d => d.date >= cutoff);
    }
    
    return filteredData.sort((a, b) => a.date - b.date);
  }, [selectedExercise, workouts, progressTimeRange]);

  // Calculate progress stats
  const progressStats = useMemo(() => {
    if (exerciseProgressData.length < 2) return null;
    
    const first = exerciseProgressData[0];
    const last = exerciseProgressData[exerciseProgressData.length - 1];
    const max = Math.max(...exerciseProgressData.map(d => d.weight));
    const min = Math.min(...exerciseProgressData.map(d => d.weight));
    
    const weightGain = last.weight - first.weight;
    const percentGain = ((last.weight - first.weight) / first.weight * 100).toFixed(1);
    const avgVolume = Math.round(exerciseProgressData.reduce((sum, d) => sum + d.volume, 0) / exerciseProgressData.length);
    
    return {
      startWeight: first.weight,
      currentWeight: last.weight,
      maxWeight: max,
      minWeight: min,
      weightGain,
      percentGain,
      avgVolume,
      totalSessions: exerciseProgressData.length
    };
  }, [exerciseProgressData]);

  // Calculate current cycle info
  const currentCycleDay = useMemo(() => {
    if (!cycleTrackingEnabled) return null;
    return cycleConfig.lastPeriodDate 
      ? calculateCycleDay(cycleConfig.lastPeriodDate, cycleConfig.cycleLength)
      : cycleConfig.currentCycleDay;
  }, [cycleTrackingEnabled, cycleConfig]);

  const currentPhase = useMemo(() => {
    if (!cycleTrackingEnabled || !currentCycleDay) return null;
    return getCyclePhase(currentCycleDay, cycleConfig.cycleLength);
  }, [cycleTrackingEnabled, currentCycleDay, cycleConfig.cycleLength]);

  const addExercise = () => {
    if (newExercise.name) {
      setNewWorkout(prev => ({
        ...prev,
        exercises: [...prev.exercises, { ...newExercise, id: Date.now() }]
      }));
      setNewExercise({ name: '', sets: 3, reps: 10, weight: '', notes: '' });
    }
  };

  const removeExercise = (id) => {
    setNewWorkout(prev => ({
      ...prev,
      exercises: prev.exercises.filter(e => e.id !== id)
    }));
  };

  const addCardioSegment = () => {
    if (newCardioSegment.duration > 0) {
      setNewWorkout(prev => ({
        ...prev,
        cardioSegments: [...(prev.cardioSegments || []), { ...newCardioSegment, id: Date.now() }]
      }));
      setNewCardioSegment({ type: 'warmup', cardioType: 'walking', duration: 10, distance: '', steps: '', notes: '' });
    }
  };

  const removeCardioSegment = (id) => {
    setNewWorkout(prev => ({
      ...prev,
      cardioSegments: (prev.cardioSegments || []).filter(s => s.id !== id)
    }));
  };

  // Generate a 90-day workout plan (cycle-aware)
  const generateWorkoutPlan = () => {
    const { goal, experienceLevel, daysPerWeek, startDate } = planConfig;
    const splitTemplate = SPLIT_TEMPLATES[daysPerWeek][goal];
    
    const weeks = [];
    const start = new Date(startDate);
    
    // Get starting cycle day if cycle tracking is enabled
    let startingCycleDay = cycleTrackingEnabled 
      ? (cycleConfig.lastPeriodDate 
          ? calculateCycleDay(cycleConfig.lastPeriodDate, cycleConfig.cycleLength)
          : cycleConfig.currentCycleDay)
      : null;
    
    // Calculate progressive overload phases
    // Phase 1: Weeks 1-4 (Foundation)
    // Phase 2: Weeks 5-8 (Building)
    // Phase 3: Weeks 9-12 (Peak)
    // Week 13: Deload
    
    for (let week = 0; week < 13; week++) {
      const weekDays = [];
      const phase = week < 4 ? 1 : week < 8 ? 2 : week < 12 ? 3 : 0;
      const programPhase = week < 4 ? 'Foundation' : week < 8 ? 'Building' : week < 12 ? 'Peak' : 'Deload';
      const baseMultiplier = phase === 0 ? 0.6 : phase === 1 ? 1 : phase === 2 ? 1.1 : 1.15;
      
      for (let day = 0; day < 7; day++) {
        const dayDate = new Date(start);
        dayDate.setDate(start.getDate() + (week * 7) + day);
        
        // Calculate cycle day for this date
        const daysFromStart = (week * 7) + day;
        const cycleDayForDate = cycleTrackingEnabled && startingCycleDay
          ? ((startingCycleDay + daysFromStart - 1) % cycleConfig.cycleLength) + 1
          : null;
        const cyclePhaseForDate = cycleDayForDate ? getCyclePhase(cycleDayForDate, cycleConfig.cycleLength) : null;
        const phaseInfo = cyclePhaseForDate ? CYCLE_PHASES[cyclePhaseForDate] : null;
        
        // Apply cycle-based workout swaps
        let templateKey = splitTemplate[day];
        if (phaseInfo?.workoutSwaps?.[templateKey]) {
          templateKey = phaseInfo.workoutSwaps[templateKey];
        }
        
        const template = WORKOUT_TEMPLATES[templateKey];
        
        // Calculate cycle multiplier
        const cycleMultiplier = phaseInfo ? phaseInfo.volumeMultiplier : 1;
        const intensityMultiplier = phaseInfo ? phaseInfo.intensityMultiplier : 1;
        
        if (template.type === 'rest') {
          weekDays.push({
            date: dayDate.toISOString(),
            dayOfWeek: day,
            type: 'rest',
            name: 'Rest Day',
            completed: false,
            cycleDay: cycleDayForDate,
            cyclePhase: cyclePhaseForDate,
            intensityLevel: phaseInfo ? Math.round(intensityMultiplier * 100) : 100
          });
        } else if (template.type === 'weights') {
          const exercises = template.exercises[experienceLevel].map(ex => ({
            ...ex,
            sets: Math.round(ex.sets * cycleMultiplier * baseMultiplier),
            targetReps: ex.reps
          }));
          
          const baseDuration = experienceLevel === 'beginner' ? 45 : experienceLevel === 'intermediate' ? 60 : 75;
          
          weekDays.push({
            date: dayDate.toISOString(),
            dayOfWeek: day,
            type: 'weights',
            name: template.name,
            exercises,
            duration: Math.round(baseDuration * cycleMultiplier),
            completed: false,
            phase,
            cycleDay: cycleDayForDate,
            cyclePhase: cyclePhaseForDate,
            cycleNote: phaseInfo?.recommendations?.exercise,
            intensityLevel: phaseInfo ? Math.round(intensityMultiplier * 100) : 100
          });
        } else if (template.type === 'hiit') {
          const baseDuration = template.duration[experienceLevel] || template.duration;
          weekDays.push({
            date: dayDate.toISOString(),
            dayOfWeek: day,
            type: 'hiit',
            name: template.name,
            duration: Math.round((typeof baseDuration === 'number' ? baseDuration : 25) * cycleMultiplier),
            rounds: Math.round((template.rounds?.[experienceLevel] || 6) * cycleMultiplier * baseMultiplier),
            completed: false,
            phase,
            cycleDay: cycleDayForDate,
            cyclePhase: cyclePhaseForDate,
            cycleNote: phaseInfo?.recommendations?.exercise,
            intensityLevel: phaseInfo ? Math.round(intensityMultiplier * 100) : 100
          });
        } else if (template.type === 'cardio') {
          const baseDuration = template.duration[experienceLevel] || template.duration;
          weekDays.push({
            date: dayDate.toISOString(),
            dayOfWeek: day,
            type: 'cardio',
            cardioType: template.cardioType || 'running',
            name: template.name,
            duration: Math.round((typeof baseDuration === 'number' ? baseDuration : 30) * cycleMultiplier * baseMultiplier),
            completed: false,
            phase,
            cycleDay: cycleDayForDate,
            cyclePhase: cyclePhaseForDate,
            cycleNote: phaseInfo?.recommendations?.exercise,
            intensityLevel: phaseInfo ? Math.round(intensityMultiplier * 100) : 100
          });
        } else if (template.type === 'yoga') {
          const baseDuration = template.duration[experienceLevel] || template.duration || 30;
          weekDays.push({
            date: dayDate.toISOString(),
            dayOfWeek: day,
            type: 'yoga',
            name: template.name,
            exercises: template.exercises,
            duration: typeof baseDuration === 'number' ? baseDuration : 30,
            completed: false,
            phase,
            cycleDay: cycleDayForDate,
            cyclePhase: cyclePhaseForDate,
            cycleNote: phaseInfo?.recommendations?.exercise,
            intensityLevel: phaseInfo ? Math.round(intensityMultiplier * 100) : 100
          });
        }
      }
      
      weeks.push({
        weekNumber: week + 1,
        phase: programPhase,
        days: weekDays
      });
    }
    
    const newPlan = {
      id: Date.now(),
      createdAt: new Date().toISOString(),
      startDate: startDate,
      endDate: new Date(start.getTime() + 90 * 86400000).toISOString(),
      goal,
      goalLabel: FITNESS_GOALS.find(g => g.value === goal)?.label,
      experienceLevel,
      daysPerWeek,
      weeks,
      isActive: true,
      previousPlanId: activePlan?.id || null,
      notes: planConfig.notes,
      cycleTrackingEnabled
    };
    
    // Deactivate current plan if exists
    if (activePlan) {
      setWorkoutPlans(prev => prev.map(p => 
        p.id === activePlan.id ? { ...p, isActive: false } : p
      ));
    }
    
    setWorkoutPlans(prev => [...prev, newPlan]);
    setActivePlan(newPlan);
    setShowPlanGenerator(false);
    setActiveView('plan');
    setSelectedPlanWeek(1);
  };

  // Mark a planned workout as completed
  const markWorkoutCompleted = (weekIndex, dayIndex) => {
    if (!activePlan) return;
    
    const updatedPlan = { ...activePlan };
    updatedPlan.weeks[weekIndex].days[dayIndex].completed = true;
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
  };

  // Update exercise weight in a planned workout
  const updatePlannedExerciseWeight = (weekIndex, dayIndex, exerciseIndex, weight) => {
    if (!activePlan) return;
    
    const updatedPlan = { ...activePlan };
    if (updatedPlan.weeks[weekIndex].days[dayIndex].exercises) {
      updatedPlan.weeks[weekIndex].days[dayIndex].exercises[exerciseIndex].loggedWeight = weight;
    }
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
  };

  // Update exercise sets completed
  const updatePlannedExerciseSets = (weekIndex, dayIndex, exerciseIndex, completedSets) => {
    if (!activePlan) return;
    
    const updatedPlan = { ...activePlan };
    if (updatedPlan.weeks[weekIndex].days[dayIndex].exercises) {
      updatedPlan.weeks[weekIndex].days[dayIndex].exercises[exerciseIndex].completedSets = completedSets;
    }
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
  };

  // Update exercise reps completed
  const updatePlannedExerciseReps = (weekIndex, dayIndex, exerciseIndex, completedReps) => {
    if (!activePlan) return;
    
    const updatedPlan = { ...activePlan };
    if (updatedPlan.weeks[weekIndex].days[dayIndex].exercises) {
      updatedPlan.weeks[weekIndex].days[dayIndex].exercises[exerciseIndex].completedReps = completedReps;
    }
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
  };

  // Add notes to a planned workout
  const updatePlannedWorkoutNotes = (weekIndex, dayIndex, notes) => {
    if (!activePlan) return;
    
    const updatedPlan = { ...activePlan };
    updatedPlan.weeks[weekIndex].days[dayIndex].notes = notes;
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
  };

  // Update mood for a planned workout
  const updatePlannedWorkoutMood = (weekIndex, dayIndex, mood) => {
    if (!activePlan) return;
    
    const updatedPlan = { ...activePlan };
    updatedPlan.weeks[weekIndex].days[dayIndex].mood = mood;
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
  };

  // Complete and log a planned workout (also adds to workout history)
  const completeAndLogPlannedWorkout = (weekIndex, dayIndex) => {
    if (!activePlan) return;
    
    const day = activePlan.weeks[weekIndex].days[dayIndex];
    
    // Create a workout entry for history
    const loggedWorkout = {
      id: Date.now(),
      type: day.type,
      date: day.date,
      duration: day.duration,
      exercises: day.exercises?.map(ex => ({
        name: ex.name,
        sets: ex.completedSets || ex.sets,
        reps: ex.completedReps || ex.targetReps || ex.reps,
        weight: ex.loggedWeight || 0
      })) || [],
      mood: day.mood || 3,
      intensity: Math.round((day.intensityLevel || 100) / 20),
      notes: day.notes || '',
      cardioType: day.cardioType,
      fromPlan: true,
      planId: activePlan.id
    };
    
    // Add to workouts history
    setWorkouts(prev => [loggedWorkout, ...prev]);
    
    // Mark as completed in plan
    markWorkoutCompleted(weekIndex, dayIndex);
    
    // Close the modal
    setSelectedPlanDay(null);
  };

  // Start logging a different/custom workout for a planned day
  const startCustomWorkoutForPlan = (weekIndex, dayIndex, originalDay) => {
    setCustomWorkoutForPlan({ weekIndex, dayIndex, originalDay });
    setSelectedPlanDay(null);
    
    // Pre-populate the new workout form with today's date
    setNewWorkout({
      type: 'weights',
      cardioType: 'running',
      date: new Date(originalDay.date).toISOString().split('T')[0],
      duration: 45,
      mood: 3,
      intensity: 3,
      notes: '',
      exercises: [],
      distance: '',
      heartRate: '',
      laps: '',
      rounds: ''
    });
    
    setShowCustomWorkoutForPlan(true);
  };

  // Save a custom workout that replaces a planned workout
  const saveCustomWorkoutForPlan = () => {
    if (!customWorkoutForPlan || !activePlan) return;
    
    const { weekIndex, dayIndex, originalDay } = customWorkoutForPlan;
    
    // Create the custom workout entry
    const customWorkout = {
      ...newWorkout,
      id: Date.now(),
      date: new Date(newWorkout.date).toISOString(),
      wasCustomWorkout: true,
      originalPlanWorkout: originalDay.name,
      fromPlan: true,
      planId: activePlan.id
    };
    
    // Add to workouts history
    setWorkouts(prev => [customWorkout, ...prev]);
    
    // Mark the original planned day as completed with a note
    const updatedPlan = { ...activePlan };
    updatedPlan.weeks[weekIndex].days[dayIndex].completed = true;
    updatedPlan.weeks[weekIndex].days[dayIndex].swappedWith = newWorkout.type === 'weights' ? 
      `Custom: ${newWorkout.exercises.length} exercises` :
      `Custom: ${WORKOUT_TYPES[newWorkout.type]?.name || newWorkout.type}`;
    updatedPlan.weeks[weekIndex].days[dayIndex].swappedWorkoutId = customWorkout.id;
    
    setActivePlan(updatedPlan);
    setWorkoutPlans(prev => prev.map(p => 
      p.id === updatedPlan.id ? updatedPlan : p
    ));
    
    // Reset and close
    setShowCustomWorkoutForPlan(false);
    setCustomWorkoutForPlan(null);
    setNewWorkout({
      type: 'cardio',
      cardioType: 'running',
      date: new Date().toISOString().split('T')[0],
      duration: 30,
      mood: 3,
      intensity: 3,
      notes: '',
      exercises: [],
      distance: '',
      heartRate: '',
      laps: '',
      rounds: ''
    });
  };

  // Calculate days remaining in current plan
  const planDaysRemaining = useMemo(() => {
    if (!activePlan) return null;
    const end = new Date(activePlan.endDate);
    const now = new Date();
    const diff = Math.ceil((end - now) / 86400000);
    return Math.max(0, diff);
  }, [activePlan]);

  // Check if user can generate a new plan (within 80-90 days of current plan or no plan)
  const canGenerateNewPlan = useMemo(() => {
    if (!activePlan) return true;
    return planDaysRemaining !== null && planDaysRemaining <= 10;
  }, [activePlan, planDaysRemaining]);

  // Calculate plan completion percentage
  const planCompletionStats = useMemo(() => {
    if (!activePlan) return null;
    
    let totalWorkouts = 0;
    let completedWorkouts = 0;
    
    activePlan.weeks.forEach(week => {
      week.days.forEach(day => {
        if (day.type !== 'rest') {
          totalWorkouts++;
          if (day.completed) completedWorkouts++;
        }
      });
    });
    
    return {
      total: totalWorkouts,
      completed: completedWorkouts,
      percentage: Math.round((completedWorkouts / totalWorkouts) * 100)
    };
  }, [activePlan]);

  const saveWorkout = () => {
    const workout = {
      ...newWorkout,
      id: Date.now(),
      date: new Date(newWorkout.date).toISOString()
    };
    setWorkouts(prev => [workout, ...prev]);
    setShowNewWorkout(false);
    setNewWorkout({
      type: 'cardio',
      cardioType: 'running',
      date: new Date().toISOString().split('T')[0],
      duration: 30,
      mood: 3,
      intensity: 3,
      notes: '',
      exercises: [],
      distance: '',
      heartRate: '',
      laps: '',
      rounds: ''
    });
  };

  const deleteWorkout = (id) => {
    setWorkouts(prev => prev.filter(w => w.id !== id));
    setSelectedWorkout(null);
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today - 86400000);
    
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div style={styles.container}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        
        * { box-sizing: border-box; }
        
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          background: #F0E8E4;
        }
        
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes slideInLeft {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.05); }
        }
        
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        
        @keyframes glow {
          0%, 100% { box-shadow: 0 0 20px rgba(201, 124, 93, 0.3); }
          50% { box-shadow: 0 0 40px rgba(201, 124, 93, 0.5); }
        }
        
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.9); }
          to { opacity: 1; transform: scale(1); }
        }
        
        @keyframes bounceIn {
          0% { opacity: 0; transform: scale(0.3); }
          50% { transform: scale(1.05); }
          70% { transform: scale(0.9); }
          100% { opacity: 1; transform: scale(1); }
        }
        
        .workout-card {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .workout-card:hover {
          transform: translateY(-4px) scale(1.01);
          box-shadow: 0 12px 40px rgba(85, 70, 64, 0.25);
        }
        
        .workout-card:active {
          transform: translateY(-2px) scale(0.99);
        }
        
        .nav-btn {
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }
        
        .nav-btn::after {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          width: 0;
          height: 0;
          background: rgba(255,255,255,0.2);
          border-radius: 50%;
          transform: translate(-50%, -50%);
          transition: width 0.4s, height 0.4s;
        }
        
        .nav-btn:hover::after {
          width: 200%;
          height: 200%;
        }
        
        .nav-btn:hover {
          transform: translateY(-2px);
        }
        
        .type-btn {
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .type-btn:hover {
          transform: scale(1.05);
          box-shadow: 0 8px 20px rgba(85, 70, 64, 0.2);
        }
        
        .action-btn {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }
        
        .action-btn::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
          transition: left 0.5s;
        }
        
        .action-btn:hover::before {
          left: 100%;
        }
        
        .action-btn:hover {
          transform: translateY(-3px);
          box-shadow: 0 15px 35px rgba(46, 134, 171, 0.4);
        }
        
        .action-btn:active {
          transform: translateY(-1px);
        }
        
        .stat-card {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .stat-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 15px 40px rgba(85, 70, 64, 0.3);
        }
        
        .icon-bounce:hover {
          animation: bounceIn 0.5s ease;
        }
        
        .shimmer-text {
          background: linear-gradient(90deg, #C97C5D 0%, #F0E8E4 50%, #C97C5D 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        
        .glow-effect {
          animation: glow 2s ease-in-out infinite;
        }
        
        .float-animation {
          animation: float 3s ease-in-out infinite;
        }
        
        input:focus, textarea:focus, select:focus {
          outline: none;
          border-color: #C97C5D !important;
          box-shadow: 0 0 0 3px rgba(201, 124, 93, 0.2);
          transition: all 0.2s ease;
        }
        
        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        
        ::-webkit-scrollbar-track {
          background: rgba(85, 70, 64, 0.1);
          border-radius: 4px;
        }
        
        ::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, #C97C5D, #554640);
          border-radius: 4px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(180deg, #C97C5D, #2E86AB);
        }
        
        .profile-tab {
          transition: all 0.25s ease;
        }
        
        .profile-tab:hover {
          background: rgba(201, 124, 93, 0.1) !important;
          transform: translateX(4px);
        }
        
        .card-gradient-1 {
          background: linear-gradient(135deg, #C97C5D 0%, #554640 100%);
        }
        
        .card-gradient-2 {
          background: linear-gradient(135deg, #2E86AB 0%, #554640 100%);
        }
        
        .card-gradient-3 {
          background: linear-gradient(135deg, #C97C5D 0%, #2E86AB 100%);
        }
        
        .animated-gradient {
          background: linear-gradient(-45deg, #C97C5D, #554640, #2E86AB, #F0E8E4);
          background-size: 400% 400%;
          animation: gradientShift 8s ease infinite;
        }
        
        .pill-btn {
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .pill-btn:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 12px rgba(85, 70, 64, 0.2);
        }
        
        .pill-btn:active {
          transform: scale(0.98);
        }
        
        .blob {
          border-radius: 50%;
          filter: blur(0px);
          transition: all 0.5s ease;
        }
        
        .blob:hover {
          filter: blur(2px);
          transform: scale(1.1);
        }
        
        .progress-bar {
          position: relative;
          overflow: hidden;
        }
        
        .progress-bar::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
          animation: shimmer 2s infinite;
        }
        
        .hover-lift {
          transition: all 0.3s ease;
        }
        
        .hover-lift:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 30px rgba(85, 70, 64, 0.2);
        }
      `}</style>

      {/* ==================== LOGIN/SIGNUP SCREEN ==================== */}
      {!isLoggedIn && (
        <div style={styles.authContainer}>
          <div style={styles.authCard}>
            <div style={{textAlign: 'center', marginBottom: '40px'}}>
              <div style={{
                width: '80px',
                height: '80px',
                background: 'linear-gradient(135deg, #C97C5D 0%, #554640 100%)',
                borderRadius: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px',
                fontSize: '36px',
                boxShadow: '0 10px 30px rgba(201, 124, 93, 0.3)'
              }}>💪</div>
              <h1 style={{fontFamily: 'inherit', fontSize: '28px', fontWeight: '800', letterSpacing: '-0.5px', margin: 0, color: '#554640'}}>
                MUSCLE<span style={{color: '#C97C5D'}}>GANG</span>
              </h1>
              <p style={{color: 'rgba(85, 70, 64, 0.6)', marginTop: '8px', fontSize: '14px'}}>Your Personal Fitness Portal</p>
              {getUsersFromStorage().length > 0 && (
                <p style={{
                  color: '#2E86AB', 
                  marginTop: '12px', 
                  fontSize: '12px',
                  background: 'rgba(46, 134, 171, 0.1)',
                  padding: '6px 14px',
                  borderRadius: '20px',
                  display: 'inline-block'
                }}>
                  {getUsersFromStorage().length} registered user{getUsersFromStorage().length !== 1 ? 's' : ''}
                </p>
              )}
            </div>

            {showLogin && !showSignup && (
              <>
                {/* Saved Accounts Quick Select */}
                {getUsersFromStorage().length > 0 && (
                  <div style={{marginBottom: '24px'}}>
                    <span style={{fontSize: '11px', color: 'rgba(85, 70, 64, 0.5)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '12px', fontWeight: '600'}}>
                      Quick Login
                    </span>
                    <div style={{display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '160px', overflowY: 'auto'}}>
                      {getUsersFromStorage().slice(0, 4).map(user => (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => setLoginForm({ email: user.email, password: '' })}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '12px 14px',
                            background: loginForm.email === user.email 
                              ? 'linear-gradient(135deg, rgba(201,124,93,0.15), rgba(201,124,93,0.05))' 
                              : 'rgba(85, 70, 64, 0.05)',
                            border: loginForm.email === user.email 
                              ? '2px solid #C97C5D' 
                              : '2px solid transparent',
                            borderRadius: '14px',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'all 0.2s ease',
                            width: '100%'
                          }}
                        >
                          <div style={{
                            width: '40px',
                            height: '40px',
                            background: 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '18px',
                            flexShrink: 0
                          }}>{user.avatar || '💪'}</div>
                          <div style={{flex: 1, minWidth: 0}}>
                            <span style={{display: 'block', fontWeight: '600', color: '#554640', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{user.name || 'User'}</span>
                            <span style={{display: 'block', fontSize: '11px', color: 'rgba(85, 70, 64, 0.5)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{user.email}</span>
                          </div>
                          {loginForm.email === user.email && (
                            <span style={{color: '#C97C5D', fontSize: '16px'}}>✓</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                <form onSubmit={handleLogin}>
                  <div style={{marginBottom: '20px'}}>
                    <label style={{display: 'block', fontSize: '13px', fontWeight: '700', color: '#554640', marginBottom: '8px'}}>Email</label>
                    <input
                      type="email"
                      value={loginForm.email}
                      onChange={e => setLoginForm(prev => ({...prev, email: e.target.value}))}
                      style={{
                        width: '100%',
                        padding: '16px 20px',
                        border: '2px solid rgba(85, 70, 64, 0.15)',
                        borderRadius: '16px',
                        fontSize: '15px',
                        background: '#fafafa',
                        color: '#554640',
                        outline: 'none',
                        transition: 'border-color 0.2s ease',
                        boxSizing: 'border-box'
                      }}
                      placeholder="demo@musclegang.com"
                    />
                  </div>
                  <div style={{marginBottom: '28px'}}>
                    <label style={{display: 'block', fontSize: '13px', fontWeight: '700', color: '#554640', marginBottom: '8px'}}>Password</label>
                    <input
                      type="password"
                      value={loginForm.password}
                      onChange={e => setLoginForm(prev => ({...prev, password: e.target.value}))}
                      style={{
                        width: '100%',
                        padding: '16px 20px',
                        border: '2px solid rgba(85, 70, 64, 0.15)',
                        borderRadius: '16px',
                        fontSize: '15px',
                        background: '#fafafa',
                        color: '#554640',
                        outline: 'none',
                        transition: 'border-color 0.2s ease',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Enter your password"
                    />
                  </div>
                  <button 
                    type="submit" 
                    onClick={handleLogin}
                    style={{
                      width: '100%',
                      padding: '18px',
                      background: 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                      border: 'none',
                      color: '#F0E8E4',
                      fontSize: '16px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      borderRadius: '16px',
                      marginBottom: '20px',
                      boxShadow: '0 8px 24px rgba(201, 124, 93, 0.35)'
                    }}
                  >
                    Login
                  </button>
                  <p style={{textAlign: 'center', fontSize: '14px', color: 'rgba(85, 70, 64, 0.6)'}}>
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => { setShowSignup(true); setShowLogin(false); }}
                      style={{background: 'none', border: 'none', color: '#2E86AB', cursor: 'pointer', fontWeight: '700', fontSize: '14px'}}
                    >
                      Sign up
                    </button>
                  </p>
                  <div style={{marginTop: '24px', padding: '18px', background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)', borderRadius: '16px', fontSize: '13px', color: 'rgba(240,232,228,0.7)'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px'}}>
                      <span style={{fontSize: '20px'}}>🎮</span>
                      <strong style={{color: '#F0E8E4'}}>Demo Account</strong>
                    </div>
                    <span style={{display: 'block', marginBottom: '4px'}}>Email: <strong style={{color: '#F0E8E4'}}>demo@musclegang.com</strong></span>
                    <span>Password: <strong style={{color: '#F0E8E4'}}>demo123</strong></span>
                  </div>
                </form>
              </>
            )}

            {showSignup && (
              <form onSubmit={handleSignup}>
                <div style={{marginBottom: '20px'}}>
                  <label style={{display: 'block', fontSize: '13px', fontWeight: '700', color: '#554640', marginBottom: '8px'}}>Name</label>
                  <input
                    type="text"
                    value={signupForm.name}
                    onChange={e => setSignupForm(prev => ({...prev, name: e.target.value}))}
                  style={{
                      width: '100%',
                      padding: '16px 20px',
                      border: '2px solid rgba(85, 70, 64, 0.15)',
                      borderRadius: '16px',
                      fontSize: '15px',
                      background: '#fafafa',
                      color: '#554640',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Your name"
                  />
                </div>
                <div style={{marginBottom: '20px'}}>
                  <label style={{display: 'block', fontSize: '13px', fontWeight: '700', color: '#554640', marginBottom: '8px'}}>Email</label>
                  <input
                    type="email"
                    value={signupForm.email}
                    onChange={e => setSignupForm(prev => ({...prev, email: e.target.value}))}
                    style={{
                      width: '100%',
                      padding: '16px 20px',
                      border: '2px solid rgba(85, 70, 64, 0.15)',
                      borderRadius: '16px',
                      fontSize: '15px',
                      background: '#fafafa',
                      color: '#554640',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="you@example.com"
                  />
                </div>
                <div style={{marginBottom: '20px'}}>
                  <label style={{display: 'block', fontSize: '13px', fontWeight: '700', color: '#554640', marginBottom: '8px'}}>Password</label>
                  <input
                    type="password"
                    value={signupForm.password}
                    onChange={e => setSignupForm(prev => ({...prev, password: e.target.value}))}
                    style={{
                      width: '100%',
                      padding: '16px 20px',
                      border: '2px solid rgba(85, 70, 64, 0.15)',
                      borderRadius: '16px',
                      fontSize: '15px',
                      background: '#fafafa',
                      color: '#554640',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Create a password"
                  />
                </div>
                <div style={{marginBottom: '28px'}}>
                  <label style={{display: 'block', fontSize: '13px', fontWeight: '700', color: '#554640', marginBottom: '8px'}}>Confirm Password</label>
                  <input
                    type="password"
                    value={signupForm.confirmPassword}
                    onChange={e => setSignupForm(prev => ({...prev, confirmPassword: e.target.value}))}
                    style={{
                      width: '100%',
                      padding: '16px 20px',
                      border: '2px solid rgba(85, 70, 64, 0.15)',
                      borderRadius: '16px',
                      fontSize: '15px',
                      background: '#fafafa',
                      color: '#554640',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Confirm password"
                  />
                </div>
                <button 
                  type="submit" 
                  onClick={handleSignup}
                  style={{
                    width: '100%',
                    padding: '18px',
                    background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
                    border: 'none',
                    color: '#F0E8E4',
                    fontSize: '16px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    borderRadius: '16px',
                    marginBottom: '20px',
                    boxShadow: '0 8px 24px rgba(46, 134, 171, 0.35)'
                  }}
                >
                  Create Account
                </button>
                <p style={{textAlign: 'center', fontSize: '14px', color: 'rgba(85, 70, 64, 0.6)'}}>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => { setShowSignup(false); setShowLogin(true); }}
                    style={{background: 'none', border: 'none', color: '#C97C5D', cursor: 'pointer', fontWeight: '700', fontSize: '14px'}}
                  >
                    Login
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== MAIN APP (when logged in) ==================== */}
      {isLoggedIn && (
        <>
          {/* Header */}
          <header style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '16px 24px',
            background: 'linear-gradient(135deg, #554640 0%, #3d332e 100%)',
            borderBottom: 'none',
            position: 'sticky',
            top: 0,
            zIndex: 100,
            boxShadow: '0 4px 20px rgba(85, 70, 64, 0.3)'
          }}>
            <div style={{display: 'flex', alignItems: 'center', gap: '14px'}}>
              <div className="icon-bounce" style={{
                width: '48px',
                height: '48px',
                background: 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                boxShadow: '0 4px 15px rgba(201, 124, 93, 0.4)',
                cursor: 'pointer'
              }}>💪</div>
              <span style={{fontSize: '20px', fontWeight: '800', letterSpacing: '-0.5px', color: '#F0E8E4'}}>MUSCLE<span style={{color: '#C97C5D'}}>GANG</span></span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
              {cycleTrackingEnabled && currentPhase && (
                <div className="hover-lift" style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: 'rgba(240,232,228,0.08)',
                  padding: '10px 16px',
                  borderRadius: '16px',
                  border: '1px solid rgba(201,124,93,0.3)',
                  cursor: 'pointer'
                }}>
                  <span style={{fontSize: '22px'}}>{CYCLE_PHASES[currentPhase].icon}</span>
                  <div>
                    <span style={{color: '#C97C5D', fontWeight: '700', fontSize: '15px'}}>Day {currentCycleDay}</span>
                    <span style={{display: 'block', color: 'rgba(240,232,228,0.5)', fontSize: '11px'}}>{CYCLE_PHASES[currentPhase].name}</span>
                  </div>
                </div>
              )}
              <div className="hover-lift" style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: 'rgba(46,134,171,0.15)',
                padding: '10px 18px',
                borderRadius: '16px',
                border: '1px solid rgba(46,134,171,0.3)'
              }}>
                <span style={{fontSize: '22px', fontWeight: '800', color: '#2E86AB'}}>{stats.thisWeek}</span>
                <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.6)'}}>this week</span>
              </div>
              {/* Profile Button */}
              <button
                onClick={() => setShowProfile(true)}
                className="hover-lift"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: 'rgba(240,232,228,0.08)',
                  border: '1px solid rgba(240,232,228,0.15)',
                  borderRadius: '16px',
                  padding: '8px 16px',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{
                  width: '40px',
                  height: '40px',
                  background: 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                  borderRadius: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                  boxShadow: '0 2px 10px rgba(201, 124, 93, 0.3)'
                }}>{userProfile.avatar}</div>
                <div style={{textAlign: 'left'}}>
                  <span style={{display: 'block', color: '#F0E8E4', fontSize: '14px', fontWeight: '700'}}>
                    {userProfile.name || 'Profile'}
                  </span>
                  <span style={{display: 'block', color: 'rgba(240,232,228,0.5)', fontSize: '11px'}}>
                    {userProfile.currentWeight ? `${userProfile.currentWeight} ${userProfile.weightUnit}` : 'View Profile'}
                  </span>
                </div>
              </button>
            </div>
          </header>

      {/* Navigation */}
      <nav style={{
        display: 'flex',
        gap: '10px',
        padding: '14px 24px',
        background: 'linear-gradient(180deg, #554640 0%, #4a3d38 100%)',
        overflowX: 'auto',
        borderBottom: '1px solid rgba(201,124,93,0.2)'
      }}>
        {['dashboard', 'meals', 'cycle', 'plan', 'progress', 'history', 'stats'].map((view, index) => (
          <button
            key={view}
            className="nav-btn"
            onClick={() => setActiveView(view)}
            style={{
              padding: '12px 20px',
              background: activeView === view 
                ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                : 'rgba(240,232,228,0.08)',
              border: activeView === view ? 'none' : '1px solid rgba(240,232,228,0.1)',
              borderRadius: '14px',
              color: activeView === view ? '#F0E8E4' : 'rgba(240,232,228,0.6)',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: activeView === view ? '0 4px 15px rgba(201, 124, 93, 0.4)' : 'none',
              animation: `slideIn 0.3s ease ${index * 0.05}s backwards`,
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            {view === 'dashboard' ? '🏠 Home' : view === 'cycle' ? '🌙 Cycle' : view === 'meals' ? '🥗 Meals' : view === 'plan' ? '📋 Plan' : view === 'progress' ? '📈 Progress' : view === 'history' ? '📅 History' : view === 'stats' ? '📊 Stats' : view.charAt(0).toUpperCase() + view.slice(1)}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main style={{padding: '24px', maxWidth: '1200px', margin: '0 auto'}}>
        {activeView === 'dashboard' && (
          <div style={{animation: 'slideIn 0.4s ease'}}>
            {/* Welcome Card */}
            <div style={{
              background: 'linear-gradient(135deg, #C97C5D 0%, #554640 100%)',
              borderRadius: '28px',
              padding: '32px',
              marginBottom: '24px',
              color: '#F0E8E4',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 20px 60px rgba(85, 70, 64, 0.3)'
            }}>
              <div className="blob float-animation" style={{position: 'absolute', top: '-30px', right: '30px', width: '100px', height: '100px', background: 'rgba(46,134,171,0.3)', borderRadius: '50%'}}></div>
              <div className="blob" style={{position: 'absolute', top: '20px', right: '120px', width: '60px', height: '60px', background: 'rgba(240,232,228,0.15)', borderRadius: '50%', animation: 'float 4s ease-in-out infinite 0.5s'}}></div>
              <div className="blob" style={{position: 'absolute', bottom: '-20px', right: '80px', width: '70px', height: '70px', background: 'rgba(46,134,171,0.2)', borderRadius: '50%', animation: 'float 3.5s ease-in-out infinite 1s'}}></div>
              <div style={{position: 'absolute', bottom: '0', left: '0', right: '0', height: '4px', background: 'linear-gradient(90deg, #2E86AB, #C97C5D, #2E86AB)', backgroundSize: '200% 100%', animation: 'shimmer 3s linear infinite'}}></div>
              <div style={{position: 'relative', zIndex: 1}}>
                <span style={{fontSize: '13px', textTransform: 'uppercase', letterSpacing: '2px', opacity: 0.7, display: 'block', marginBottom: '8px'}}>Welcome back</span>
                <h2 style={{margin: '0 0 8px', fontSize: '28px', fontWeight: '800'}}>
                  {userProfile.name || 'Athlete'}! 💪
                </h2>
                <p style={{margin: 0, opacity: 0.8, fontSize: '15px'}}>
                  {stats.thisWeek > 0 
                    ? `${stats.thisWeek} workout${stats.thisWeek > 1 ? 's' : ''} this week — you're on fire!` 
                    : "Ready to start your fitness journey today?"}
                </p>
              </div>
            </div>

            {/* Quick Action Button */}
            <button
              className="action-btn glow-effect"
              onClick={() => setShowNewWorkout(true)}
              style={{
                width: '100%',
                padding: '20px',
                background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
                border: 'none',
                borderRadius: '20px',
                color: '#F0E8E4',
                fontSize: '17px',
                fontWeight: '700',
                cursor: 'pointer',
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                boxShadow: '0 10px 30px rgba(46, 134, 171, 0.4)'
              }}
            >
              <span style={{fontSize: '20px'}}>+</span>
              Log New Workout
            </button>

            {/* Tab Preview Cards */}
            <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
              
              {/* Meals Preview Card */}
              <div 
                className="hover-lift"
                onClick={() => setActiveView('meals')}
                style={{
                  background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                  borderRadius: '24px',
                  padding: '24px',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
                }}
              >
                <div style={{position: 'absolute', top: 0, right: 0, width: '120px', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(46,134,171,0.08))', pointerEvents: 'none'}}></div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '14px'}}>
                    <div style={{
                      width: '52px',
                      height: '52px',
                      background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
                      borderRadius: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px',
                      boxShadow: '0 4px 15px rgba(46, 134, 171, 0.3)'
                    }}>🥗</div>
                    <div>
                      <h3 style={{margin: 0, fontSize: '18px', fontWeight: '700', color: '#F0E8E4'}}>Nutrition</h3>
                      <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.5)'}}>Meal planning & macros</span>
                    </div>
                  </div>
                  <span style={{color: '#2E86AB', fontSize: '20px'}}>→</span>
                </div>
                {activeMealPlan ? (
                  <div style={{display: 'flex', gap: '12px'}}>
                    <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                      <span style={{fontSize: '22px', fontWeight: '800', color: '#C97C5D', display: 'block'}}>{activeMealPlan.macroData?.targetCalories || '—'}</span>
                      <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Daily Cal</span>
                    </div>
                    <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                      <span style={{fontSize: '22px', fontWeight: '800', color: '#2E86AB', display: 'block'}}>{activeMealPlan.macroData?.macros?.protein || '—'}g</span>
                      <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Protein</span>
                    </div>
                    <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                      <span style={{fontSize: '22px', fontWeight: '800', color: '#F0E8E4', display: 'block'}}>{activeMealPlan.config?.mealsPerDay || 3}</span>
                      <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Meals/Day</span>
                    </div>
                  </div>
                ) : (
                  <div style={{background: 'rgba(46,134,171,0.15)', borderRadius: '14px', padding: '16px', textAlign: 'center'}}>
                    <span style={{fontSize: '14px', color: '#2E86AB', fontWeight: '600'}}>Create your personalized meal plan →</span>
                  </div>
                )}
              </div>

              {/* Cycle Preview Card */}
              <div 
                className="hover-lift"
                onClick={() => setActiveView('cycle')}
                style={{
                  background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                  borderRadius: '24px',
                  padding: '24px',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
                }}
              >
                <div style={{position: 'absolute', top: 0, right: 0, width: '120px', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(201,124,93,0.08))', pointerEvents: 'none'}}></div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '14px'}}>
                    <div style={{
                      width: '52px',
                      height: '52px',
                      background: cycleTrackingEnabled && currentPhase ? CYCLE_PHASES[currentPhase].color : 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                      borderRadius: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px',
                      boxShadow: '0 4px 15px rgba(201, 124, 93, 0.3)'
                    }}>{cycleTrackingEnabled && currentPhase ? CYCLE_PHASES[currentPhase].icon : '🌙'}</div>
                    <div>
                      <h3 style={{margin: 0, fontSize: '18px', fontWeight: '700', color: '#F0E8E4'}}>Cycle Sync</h3>
                      <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.5)'}}>Hormone-optimized training</span>
                    </div>
                  </div>
                  <span style={{color: '#C97C5D', fontSize: '20px'}}>→</span>
                </div>
                {cycleTrackingEnabled && currentPhase ? (
                  <div style={{display: 'flex', gap: '12px', alignItems: 'center'}}>
                    <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px'}}>
                      <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                        <span style={{fontSize: '28px'}}>{CYCLE_PHASES[currentPhase].icon}</span>
                        <div>
                          <span style={{fontSize: '16px', fontWeight: '700', color: CYCLE_PHASES[currentPhase].color, display: 'block'}}>{CYCLE_PHASES[currentPhase].name}</span>
                          <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)'}}>Day {currentCycleDay} of cycle</span>
                        </div>
                      </div>
                    </div>
                    <div style={{background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                      <span style={{fontSize: '18px', fontWeight: '800', color: CYCLE_PHASES[currentPhase].intensityMultiplier >= 1 ? '#2E86AB' : '#C97C5D', display: 'block'}}>
                        {Math.round(CYCLE_PHASES[currentPhase].intensityMultiplier * 100)}%
                      </span>
                      <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Intensity</span>
                    </div>
                  </div>
                ) : (
                  <div style={{background: 'rgba(201,124,93,0.15)', borderRadius: '14px', padding: '16px', textAlign: 'center'}}>
                    <span style={{fontSize: '14px', color: '#C97C5D', fontWeight: '600'}}>
                      {userProfile.cycleTracking?.status === 'not_applicable' ? 'Standard periodization active' : 'Enable cycle-synced training →'}
                    </span>
                  </div>
                )}
              </div>

              {/* Plan Preview Card */}
              <div 
                className="hover-lift"
                onClick={() => setActiveView('plan')}
                style={{
                  background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                  borderRadius: '24px',
                  padding: '24px',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
                }}
              >
                <div style={{position: 'absolute', top: 0, right: 0, width: '120px', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(46,134,171,0.08))', pointerEvents: 'none'}}></div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '14px'}}>
                    <div style={{
                      width: '52px',
                      height: '52px',
                      background: 'linear-gradient(135deg, #554640 0%, #3d332e 100%)',
                      border: '2px solid #C97C5D',
                      borderRadius: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px'
                    }}>📋</div>
                    <div>
                      <h3 style={{margin: 0, fontSize: '18px', fontWeight: '700', color: '#F0E8E4'}}>90-Day Plan</h3>
                      <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.5)'}}>Progressive training program</span>
                    </div>
                  </div>
                  <span style={{color: '#C97C5D', fontSize: '20px'}}>→</span>
                </div>
                {activePlan ? (
                  <div>
                    <div style={{display: 'flex', gap: '12px', marginBottom: '12px'}}>
                      <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                        <span style={{fontSize: '22px', fontWeight: '800', color: '#2E86AB', display: 'block'}}>{planDaysRemaining}</span>
                        <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Days Left</span>
                      </div>
                      <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                        <span style={{fontSize: '22px', fontWeight: '800', color: '#C97C5D', display: 'block'}}>Wk {selectedPlanWeek}</span>
                        <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Current</span>
                      </div>
                      <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                        <span style={{fontSize: '22px', fontWeight: '800', color: '#F0E8E4', display: 'block'}}>{activePlan.daysPerWeek}</span>
                        <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Days/Wk</span>
                      </div>
                    </div>
                    {planCompletionStats && (
                      <div style={{background: 'rgba(0,0,0,0.15)', borderRadius: '10px', padding: '8px', overflow: 'hidden'}}>
                        <div style={{
                          height: '6px',
                          background: 'rgba(0,0,0,0.3)',
                          borderRadius: '3px',
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            height: '100%',
                            width: `${planCompletionStats.percentage}%`,
                            background: 'linear-gradient(90deg, #C97C5D, #2E86AB)',
                            borderRadius: '3px',
                            transition: 'width 0.3s ease'
                          }}></div>
                        </div>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', display: 'block', marginTop: '6px', textAlign: 'center'}}>
                          {planCompletionStats.completed}/{planCompletionStats.total} workouts completed ({planCompletionStats.percentage}%)
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{background: 'rgba(201,124,93,0.15)', borderRadius: '14px', padding: '16px', textAlign: 'center'}}>
                    <span style={{fontSize: '14px', color: '#C97C5D', fontWeight: '600'}}>Generate your 90-day program →</span>
                  </div>
                )}
              </div>

              {/* Progress Preview Card */}
              <div 
                className="hover-lift"
                onClick={() => setActiveView('progress')}
                style={{
                  background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                  borderRadius: '24px',
                  padding: '24px',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
                }}
              >
                <div style={{position: 'absolute', top: 0, right: 0, width: '120px', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(46,134,171,0.08))', pointerEvents: 'none'}}></div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '14px'}}>
                    <div style={{
                      width: '52px',
                      height: '52px',
                      background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
                      borderRadius: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px',
                      boxShadow: '0 4px 15px rgba(46, 134, 171, 0.3)'
                    }}>📈</div>
                    <div>
                      <h3 style={{margin: 0, fontSize: '18px', fontWeight: '700', color: '#F0E8E4'}}>Progress</h3>
                      <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.5)'}}>Track your strength gains</span>
                    </div>
                  </div>
                  <span style={{color: '#2E86AB', fontSize: '20px'}}>→</span>
                </div>
                <div style={{display: 'flex', gap: '12px'}}>
                  <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                    <span style={{fontSize: '22px', fontWeight: '800', color: '#C97C5D', display: 'block'}}>{stats.totalWorkouts}</span>
                    <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Workouts</span>
                  </div>
                  <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                    <span style={{fontSize: '22px', fontWeight: '800', color: '#F0E8E4', display: 'block'}}>{Math.floor(stats.totalDuration / 60)}h</span>
                    <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Total Time</span>
                  </div>
                  <div style={{flex: 1, background: 'rgba(0,0,0,0.2)', borderRadius: '14px', padding: '14px', textAlign: 'center'}}>
                    <span style={{fontSize: '22px', fontWeight: '800', color: '#2E86AB', display: 'block'}}>{allExercises.length}</span>
                    <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>Exercises</span>
                  </div>
                </div>
              </div>

              {/* Recent Activity Mini Section */}
              <div style={{marginTop: '8px'}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', color: '#554640', margin: 0, display: 'flex', alignItems: 'center', gap: '8px'}}>
                    <span style={{width: '3px', height: '18px', background: 'linear-gradient(180deg, #C97C5D, #2E86AB)', borderRadius: '2px'}}></span>
                    Recent Workouts
                  </h3>
                  <span 
                    onClick={() => setActiveView('history')}
                    style={{fontSize: '12px', color: '#2E86AB', fontWeight: '600', cursor: 'pointer'}}
                  >View All →</span>
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                  {workouts.slice(0, 3).map((workout, index) => (
                    <div
                      key={workout.id}
                      className="workout-card"
                      onClick={() => setSelectedWorkout(workout)}
                      style={{
                        background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                        borderRadius: '16px',
                        padding: '14px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        borderLeft: '3px solid #C97C5D',
                        animation: `slideIn 0.4s ease ${index * 0.08}s backwards`
                      }}
                    >
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                        <div style={{
                          width: '42px',
                          height: '42px',
                          background: 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                          borderRadius: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '18px'
                        }}>
                          {WORKOUT_TYPES[workout.type]?.icon}
                        </div>
                        <div>
                          <span style={{fontWeight: '600', fontSize: '14px', display: 'block', color: '#F0E8E4'}}>
                            {WORKOUT_TYPES[workout.type]?.name}
                          </span>
                          <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)'}}>
                            {new Date(workout.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                      </div>
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                        <span style={{fontWeight: '700', color: '#2E86AB', fontSize: '15px'}}>{workout.duration}m</span>
                        <span style={{fontSize: '20px'}}>{MOOD_OPTIONS[workout.mood - 1]?.emoji}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MEALS VIEW ==================== */}
        {activeView === 'meals' && (
          <div style={{animation: 'slideIn 0.4s ease'}}>
            {!showMealPlanSetup && !activeMealPlan && (
              <>
                {/* Header with decorative image */}
                <div style={{
                  background: 'linear-gradient(135deg, #C97C5D 0%, #554640 100%)',
                  borderRadius: '24px',
                  padding: '32px',
                  marginBottom: '24px',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 10px 40px rgba(85, 70, 64, 0.3)'
                }}>
                  <div style={{position: 'relative', zIndex: 1}}>
                    <h2 style={{margin: '0 0 8px', fontSize: '24px', fontWeight: '800', color: '#F0E8E4'}}>
                      Meal Planning
                    </h2>
                    <p style={{margin: 0, color: 'rgba(240,232,228,0.7)', fontSize: '14px'}}>
                      Create a personalized meal plan based on your goals and preferences
                    </p>
                  </div>
                  {/* Decorative circles */}
                  <div className="blob float-animation" style={{position: 'absolute', top: '-20px', right: '20px', width: '80px', height: '80px', background: 'rgba(46,134,171,0.3)', borderRadius: '50%'}}></div>
                  <div className="blob" style={{position: 'absolute', bottom: '-10px', right: '80px', width: '50px', height: '50px', background: 'rgba(240,232,228,0.15)', borderRadius: '50%', animation: 'float 4s ease-in-out infinite 0.5s'}}></div>
                </div>

                {/* Cycle Phase Card */}
                {cycleTrackingEnabled && currentPhase && (
                  <div style={{
                    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                    border: `2px solid ${CYCLE_PHASES[currentPhase].color}60`,
                    borderRadius: '20px',
                    padding: '20px',
                    marginBottom: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
                  }}>
                    <span style={{fontSize: '40px'}}>{CYCLE_PHASES[currentPhase].icon}</span>
                    <div>
                      <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px'}}>Current Cycle Phase</span>
                      <span style={{display: 'block', fontSize: '18px', fontWeight: '700', color: CYCLE_PHASES[currentPhase].color}}>
                        {CYCLE_PHASES[currentPhase].name}
                      </span>
                      <span style={{fontSize: '13px', color: 'rgba(240,232,228,0.6)'}}>
                        Your meal plan will be optimized for this phase
                      </span>
                    </div>
                  </div>
                )}

                {/* Create Plan Button */}
                <button
                  className="action-btn"
                  onClick={() => setShowMealPlanSetup(true)}
                  style={{
                    width: '100%',
                    padding: '20px',
                    background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
                    border: 'none',
                    borderRadius: '20px',
                    color: '#F0E8E4',
                    fontSize: '17px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '12px',
                    boxShadow: '0 10px 30px rgba(46, 134, 171, 0.4)'
                  }}
                >
                  <span style={{fontSize: '24px'}}>🥗</span>
                  Create Meal Plan
                </button>
              </>
            )}

            {/* Meal Plan Setup Form */}
            {showMealPlanSetup && (
              <div style={{animation: 'slideIn 0.3s ease'}}>
                <div style={{display: 'flex', alignItems: 'center', marginBottom: '24px'}}>
                  <button
                    onClick={() => setShowMealPlanSetup(false)}
                    style={{
                      background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                      border: 'none',
                      borderRadius: '14px',
                      padding: '12px 18px',
                      color: '#F0E8E4',
                      fontSize: '18px',
                      cursor: 'pointer',
                      marginRight: '16px',
                      boxShadow: '0 4px 15px rgba(85, 70, 64, 0.3)'
                    }}
                  >
                    ‹
                  </button>
                  <h2 style={{margin: 0, fontSize: '22px', fontWeight: '800', color: '#554640'}}>Create Meal Plan</h2>
                </div>

                {/* Diet Type */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#554640'}}>What's your diet?</h3>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
                    {DIET_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        onClick={() => setMealPlanConfig(prev => ({...prev, dietType: option.id}))}
                        style={{
                          padding: '12px 18px',
                          background: mealPlanConfig.dietType === option.id 
                            ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                            : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                          border: 'none',
                          borderRadius: '20px',
                          color: '#F0E8E4',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          boxShadow: mealPlanConfig.dietType === option.id 
                            ? '0 4px 15px rgba(201, 124, 93, 0.4)'
                            : '0 4px 15px rgba(85, 70, 64, 0.2)'
                        }}
                      >
                        <span>{option.icon}</span>
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Goal */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#554640'}}>What's your goal?</h3>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
                    {MEAL_GOAL_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        onClick={() => setMealPlanConfig(prev => ({...prev, goal: option.id}))}
                        style={{
                          padding: '12px 18px',
                          background: mealPlanConfig.goal === option.id 
                            ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                            : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                          border: 'none',
                          borderRadius: '20px',
                          color: '#F0E8E4',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          boxShadow: mealPlanConfig.goal === option.id 
                            ? '0 4px 15px rgba(201, 124, 93, 0.4)'
                            : '0 4px 15px rgba(85, 70, 64, 0.2)'
                        }}
                      >
                        <span>{option.icon}</span>
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Duration */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#554640'}}>Plan duration</h3>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
                    {DURATION_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        onClick={() => setMealPlanConfig(prev => ({...prev, duration: option.id}))}
                        style={{
                          padding: '12px 18px',
                          background: mealPlanConfig.duration === option.id 
                            ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                            : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                          border: 'none',
                          borderRadius: '20px',
                          color: '#F0E8E4',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          boxShadow: mealPlanConfig.duration === option.id 
                            ? '0 4px 15px rgba(201, 124, 93, 0.4)'
                            : '0 4px 15px rgba(85, 70, 64, 0.2)'
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Meals & Snacks */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#554640'}}>Daily meals & snacks</h3>
                  
                  <div style={{marginBottom: '16px'}}>
                    <span style={{fontSize: '14px', color: '#554640', display: 'block', marginBottom: '8px', fontWeight: '500'}}>Meals per day</span>
                    <div style={{display: 'flex', gap: '10px'}}>
                      {[1, 2, 3, 4, 5].map(num => (
                        <button
                          key={num}
                          onClick={() => setMealPlanConfig(prev => ({...prev, mealsPerDay: num}))}
                          style={{
                            width: '52px',
                            height: '52px',
                            background: mealPlanConfig.mealsPerDay === num 
                              ? 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)' 
                              : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                            border: 'none',
                            borderRadius: '14px',
                            color: '#F0E8E4',
                            fontSize: '18px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            boxShadow: mealPlanConfig.mealsPerDay === num 
                              ? '0 4px 15px rgba(46, 134, 171, 0.4)'
                              : '0 4px 15px rgba(85, 70, 64, 0.2)'
                          }}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span style={{fontSize: '14px', color: '#554640', display: 'block', marginBottom: '8px', fontWeight: '500'}}>Snacks per day</span>
                    <div style={{display: 'flex', gap: '10px'}}>
                      {[0, 1, 2, 3].map(num => (
                        <button
                          key={num}
                          onClick={() => setMealPlanConfig(prev => ({...prev, snacksPerDay: num}))}
                          style={{
                            width: '52px',
                            height: '52px',
                            background: mealPlanConfig.snacksPerDay === num 
                              ? 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)' 
                              : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                            border: 'none',
                            borderRadius: '14px',
                            color: '#F0E8E4',
                            fontSize: '18px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            boxShadow: mealPlanConfig.snacksPerDay === num 
                              ? '0 4px 15px rgba(46, 134, 171, 0.4)'
                              : '0 4px 15px rgba(85, 70, 64, 0.2)'
                          }}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Allergies */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '8px', color: '#554640'}}>Any food allergies?</h3>
                  <p style={{fontSize: '13px', color: 'rgba(85, 70, 64, 0.7)', marginBottom: '12px'}}>Select all that apply</p>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
                    {ALLERGY_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        onClick={() => toggleAllergy(option.id)}
                        style={{
                          padding: '10px 16px',
                          background: mealPlanConfig.allergies.includes(option.id) 
                            ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                            : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                          border: 'none',
                          borderRadius: '20px',
                          color: '#F0E8E4',
                          fontSize: '13px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          boxShadow: mealPlanConfig.allergies.includes(option.id) 
                            ? '0 4px 15px rgba(201, 124, 93, 0.4)'
                            : '0 4px 15px rgba(85, 70, 64, 0.2)'
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Health Conditions */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '8px', color: '#554640'}}>Any health conditions?</h3>
                  <p style={{fontSize: '13px', color: 'rgba(85, 70, 64, 0.7)', marginBottom: '12px'}}>We'll adjust recommendations accordingly</p>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
                    {CONDITION_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        onClick={() => toggleCondition(option.id)}
                        style={{
                          padding: '10px 16px',
                          background: mealPlanConfig.conditions.includes(option.id) 
                            ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                            : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                          border: 'none',
                          borderRadius: '20px',
                          color: '#F0E8E4',
                          fontSize: '13px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          boxShadow: mealPlanConfig.conditions.includes(option.id) 
                            ? '0 4px 15px rgba(201, 124, 93, 0.4)'
                            : '0 4px 15px rgba(85, 70, 64, 0.2)'
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Other Restrictions */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '8px', color: '#554640'}}>Other restrictions?</h3>
                  <p style={{fontSize: '13px', color: 'rgba(85, 70, 64, 0.7)', marginBottom: '12px'}}>Any other foods to avoid (optional)</p>
                  <textarea
                    value={mealPlanConfig.otherRestriction}
                    onChange={e => setMealPlanConfig(prev => ({...prev, otherRestriction: e.target.value}))}
                    placeholder="e.g., nightshades, corn, specific ingredients..."
                    style={{
                      width: '100%',
                      padding: '16px 18px',
                      background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                      border: 'none',
                      borderRadius: '16px',
                      color: '#F0E8E4',
                      fontSize: '14px',
                      minHeight: '90px',
                      resize: 'vertical',
                      boxShadow: '0 4px 15px rgba(85, 70, 64, 0.2)'
                    }}
                  />
                </div>

                {/* Custom Macros */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '8px', color: '#554640'}}>Custom macro targets</h3>
                  <p style={{fontSize: '13px', color: 'rgba(85, 70, 64, 0.7)', marginBottom: '12px'}}>Leave blank to auto-calculate based on your profile</p>
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px'}}>
                    {['protein', 'carbs', 'fat'].map(macro => (
                      <div key={macro}>
                        <label style={{fontSize: '12px', color: '#554640', display: 'block', marginBottom: '8px', textTransform: 'capitalize', fontWeight: '600'}}>
                          {macro} (g)
                        </label>
                        <input
                          type="number"
                          value={mealPlanConfig.customMacros[macro]}
                          onChange={e => setMealPlanConfig(prev => ({
                            ...prev, 
                            customMacros: {...prev.customMacros, [macro]: e.target.value}
                          }))}
                          placeholder="Auto"
                          style={{
                            width: '100%',
                            padding: '14px',
                            background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                            border: 'none',
                            borderRadius: '14px',
                            color: '#F0E8E4',
                            fontSize: '16px',
                            textAlign: 'center',
                            boxShadow: '0 4px 15px rgba(85, 70, 64, 0.2)'
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recipe Detail Level */}
                <div style={{marginBottom: '28px'}}>
                  <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#554640'}}>Recipe detail level</h3>
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px'}}>
                    <button
                      onClick={() => setMealPlanConfig(prev => ({...prev, recipeDetail: 'simple'}))}
                      style={{
                        padding: '22px',
                        background: mealPlanConfig.recipeDetail === 'simple' 
                          ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                          : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                        border: 'none',
                        borderRadius: '18px',
                        cursor: 'pointer',
                        textAlign: 'center',
                        boxShadow: mealPlanConfig.recipeDetail === 'simple' 
                          ? '0 6px 20px rgba(201, 124, 93, 0.4)'
                          : '0 4px 15px rgba(85, 70, 64, 0.2)'
                      }}
                    >
                      <span style={{fontSize: '15px', fontWeight: '700', color: '#F0E8E4', display: 'block'}}>Simple Suggestions</span>
                      <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.6)'}}>Quick meal ideas</span>
                    </button>
                    <button
                      onClick={() => setMealPlanConfig(prev => ({...prev, recipeDetail: 'full'}))}
                      style={{
                        padding: '22px',
                        background: mealPlanConfig.recipeDetail === 'full' 
                          ? 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)' 
                          : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                        border: 'none',
                        borderRadius: '18px',
                        cursor: 'pointer',
                        textAlign: 'center',
                        boxShadow: mealPlanConfig.recipeDetail === 'full' 
                          ? '0 6px 20px rgba(201, 124, 93, 0.4)'
                          : '0 4px 15px rgba(85, 70, 64, 0.2)'
                      }}
                    >
                      <span style={{fontSize: '15px', fontWeight: '700', color: '#F0E8E4', display: 'block'}}>Full Recipes</span>
                      <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.6)'}}>Ingredients & instructions</span>
                    </button>
                  </div>
                </div>

                {/* Use Favorites Toggle */}
                <div style={{
                  background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                  borderRadius: '18px',
                  padding: '22px',
                  marginBottom: '28px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxShadow: '0 4px 15px rgba(85, 70, 64, 0.2)'
                }}>
                  <div>
                    <span style={{fontSize: '15px', fontWeight: '700', color: '#F0E8E4', display: 'block'}}>Use my favorites when possible</span>
                    <span style={{fontSize: '13px', color: 'rgba(240,232,228,0.6)'}}>Prioritize recipes you've saved</span>
                  </div>
                  <button
                    onClick={() => setMealPlanConfig(prev => ({...prev, useFavorites: !prev.useFavorites}))}
                    style={{
                      width: '56px',
                      height: '32px',
                      background: mealPlanConfig.useFavorites 
                        ? 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)' 
                        : 'rgba(0,0,0,0.3)',
                      borderRadius: '16px',
                      border: 'none',
                      cursor: 'pointer',
                      position: 'relative',
                      transition: 'background 0.2s ease',
                      boxShadow: mealPlanConfig.useFavorites ? '0 4px 12px rgba(46, 134, 171, 0.4)' : 'none'
                    }}
                  >
                    <div style={{
                      width: '24px',
                      height: '24px',
                      background: '#F0E8E4',
                      borderRadius: '50%',
                      position: 'absolute',
                      top: '4px',
                      left: mealPlanConfig.useFavorites ? '28px' : '4px',
                      transition: 'left 0.2s ease',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
                    }}></div>
                  </button>
                </div>

                {/* Generate Button */}
                <button
                  className="action-btn"
                  onClick={generateMealPlan}
                  disabled={!mealPlanConfig.dietType || !mealPlanConfig.goal || !mealPlanConfig.duration}
                  style={{
                    width: '100%',
                    padding: '20px',
                    background: (mealPlanConfig.dietType && mealPlanConfig.goal && mealPlanConfig.duration)
                      ? 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)'
                      : 'rgba(85, 70, 64, 0.3)',
                    border: 'none',
                    borderRadius: '20px',
                    color: (mealPlanConfig.dietType && mealPlanConfig.goal && mealPlanConfig.duration) ? '#F0E8E4' : 'rgba(240,232,228,0.4)',
                    fontSize: '17px',
                    fontWeight: '700',
                    cursor: (mealPlanConfig.dietType && mealPlanConfig.goal && mealPlanConfig.duration) ? 'pointer' : 'not-allowed',
                    boxShadow: (mealPlanConfig.dietType && mealPlanConfig.goal && mealPlanConfig.duration) 
                      ? '0 10px 30px rgba(46, 134, 171, 0.4)' 
                      : 'none'
                  }}
                >
                  Generate Meal Plan
                </button>
              </div>
            )}

            {/* Active Meal Plan Display */}
            {activeMealPlan && !showMealPlanSetup && (
              <div style={{animation: 'slideIn 0.3s ease'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px'}}>
                  <div>
                    <h2 style={{margin: '0 0 4px', fontSize: '22px', fontWeight: '800', color: '#554640'}}>Your Meal Plan</h2>
                    <span style={{fontSize: '13px', color: 'rgba(85, 70, 64, 0.7)'}}>
                      {DIET_OPTIONS.find(d => d.id === activeMealPlan.config.dietType)?.label} • {MEAL_GOAL_OPTIONS.find(g => g.id === activeMealPlan.config.goal)?.label}
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveMealPlan(null)}
                    style={{
                      padding: '12px 20px',
                      background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                      border: 'none',
                      borderRadius: '14px',
                      color: '#F0E8E4',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      boxShadow: '0 4px 15px rgba(85, 70, 64, 0.3)'
                    }}
                  >
                    New Plan
                  </button>
                </div>

                {/* Macro Targets Card */}
                {activeMealPlan.macroData && (
                  <div style={{
                    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                    borderRadius: '24px',
                    padding: '28px',
                    marginBottom: '24px',
                    boxShadow: '0 10px 40px rgba(85, 70, 64, 0.3)'
                  }}>
                    <h3 style={{margin: '0 0 20px', fontSize: '15px', fontWeight: '700', color: 'rgba(240,232,228,0.7)', textTransform: 'uppercase', letterSpacing: '1px'}}>
                      Your Daily Targets
                      {activeMealPlan.cycleTrackingEnabled && activeMealPlan.cyclePhase && (
                        <span style={{marginLeft: '10px', fontSize: '12px', color: '#C97C5D', textTransform: 'none', letterSpacing: '0'}}>
                          (adjusted for {activeMealPlan.cyclePhase} phase)
                        </span>
                      )}
                    </h3>
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '20px'}}>
                      <div style={{textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '16px'}}>
                        <span style={{fontSize: '30px', fontWeight: '800', color: '#C97C5D', display: 'block'}}>
                          {activeMealPlan.macroData.targetCalories}
                        </span>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px'}}>Calories</span>
                      </div>
                      <div style={{textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '16px'}}>
                        <span style={{fontSize: '30px', fontWeight: '800', color: '#2E86AB', display: 'block'}}>
                          {activeMealPlan.macroData.macros.protein}g
                        </span>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px'}}>Protein</span>
                      </div>
                      <div style={{textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '16px'}}>
                        <span style={{fontSize: '30px', fontWeight: '800', color: '#F0E8E4', display: 'block'}}>
                          {activeMealPlan.macroData.macros.carbs}g
                        </span>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px'}}>Carbs</span>
                      </div>
                      <div style={{textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '16px'}}>
                        <span style={{fontSize: '30px', fontWeight: '800', color: '#C97C5D', display: 'block'}}>
                          {activeMealPlan.macroData.macros.fat}g
                        </span>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px'}}>Fat</span>
                      </div>
                    </div>
                    
                    {/* Phase Summary */}
                    {activeMealPlan.macroData.phaseSummary && (
                      <p style={{
                        margin: '0 0 20px',
                        padding: '14px 16px',
                        background: 'rgba(201, 124, 93, 0.15)',
                        borderRadius: '14px',
                        fontSize: '13px',
                        color: 'rgba(240,232,228,0.8)',
                        fontStyle: 'italic',
                        borderLeft: '3px solid #C97C5D'
                      }}>
                        {activeMealPlan.macroData.phaseSummary}
                      </p>
                    )}

                    <div style={{
                      display: 'flex',
                      gap: '20px',
                      paddingTop: '20px',
                      borderTop: '1px solid rgba(240,232,228,0.1)',
                      fontSize: '12px',
                      color: 'rgba(240,232,228,0.5)',
                      flexWrap: 'wrap'
                    }}>
                      <span>BMR: {activeMealPlan.macroData.bmr} cal</span>
                      <span>TDEE: {activeMealPlan.macroData.tdee} cal</span>
                      <span>Activity: {activeMealPlan.userStats?.activityLevel || 'moderate'}</span>
                      {activeMealPlan.cycleTrackingEnabled && activeMealPlan.cyclePhase && (
                        <span style={{color: '#C97C5D', fontWeight: '600'}}>🌙 {activeMealPlan.cyclePhase}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Phase Nutrition Tips */}
                {activeMealPlan.phaseNutrition && activeMealPlan.cycleTrackingEnabled && (
                  <div style={{
                    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                    border: `2px solid ${CYCLE_PHASES[activeMealPlan.cyclePhase]?.color || '#C97C5D'}50`,
                    borderRadius: '24px',
                    padding: '24px',
                    marginBottom: '24px',
                    boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
                  }}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '18px'}}>
                      <span style={{fontSize: '32px'}}>{CYCLE_PHASES[activeMealPlan.cyclePhase]?.icon || '🌙'}</span>
                      <div>
                        <h4 style={{margin: 0, fontSize: '16px', fontWeight: '700', color: CYCLE_PHASES[activeMealPlan.cyclePhase]?.color || '#C97C5D'}}>
                          {activeMealPlan.cyclePhase.charAt(0).toUpperCase() + activeMealPlan.cyclePhase.slice(1)} Phase Nutrition
                        </h4>
                        <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.6)'}}>
                          {activeMealPlan.phaseNutrition.hydrationNote}
                        </span>
                      </div>
                    </div>
                    
                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                      <div>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '10px'}}>
                          Foods to Emphasize
                        </span>
                        <div style={{display: 'flex', flexWrap: 'wrap', gap: '8px'}}>
                          {activeMealPlan.phaseNutrition.foodsToEmphasize.slice(0, 5).map((food, i) => (
                            <span key={i} style={{
                              padding: '6px 12px',
                              background: 'rgba(46, 134, 171, 0.25)',
                              borderRadius: '12px',
                              fontSize: '11px',
                              color: '#2E86AB',
                              fontWeight: '600'
                            }}>
                              {food.split('(')[0].trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '10px'}}>
                          Foods to Limit
                        </span>
                        <div style={{display: 'flex', flexWrap: 'wrap', gap: '8px'}}>
                          {activeMealPlan.phaseNutrition.foodsToLimit.slice(0, 4).map((food, i) => (
                            <span key={i} style={{
                              padding: '6px 12px',
                              background: 'rgba(201, 124, 93, 0.25)',
                              borderRadius: '12px',
                              fontSize: '11px',
                              color: '#C97C5D',
                              fontWeight: '600'
                            }}>
                              {food.split('(')[0].trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    
                    {activeMealPlan.phaseNutrition.priorityNutrients.length > 0 && (
                      <div style={{marginTop: '18px', paddingTop: '18px', borderTop: '1px solid rgba(240,232,228,0.1)'}}>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '10px'}}>
                          Priority Nutrients
                        </span>
                        <div style={{display: 'flex', flexWrap: 'wrap', gap: '10px'}}>
                          {activeMealPlan.phaseNutrition.priorityNutrients.slice(0, 4).map((nutrient, i) => (
                            <div key={i} style={{
                              padding: '10px 14px',
                              background: 'rgba(0,0,0,0.2)',
                              borderRadius: '12px',
                              borderLeft: '3px solid #2E86AB'
                            }}>
                              <span style={{fontSize: '12px', fontWeight: '700', color: '#F0E8E4', display: 'block'}}>{nutrient.name}</span>
                              <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)'}}>{nutrient.reason}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Days */}
                {activeMealPlan.days.map((day, dayIndex) => (
                  <div key={dayIndex} style={{
                    background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                    borderRadius: '24px',
                    padding: '24px',
                    marginBottom: '18px',
                    boxShadow: '0 6px 25px rgba(85, 70, 64, 0.25)'
                  }}>
                    <h3 style={{margin: '0 0 18px', fontSize: '17px', fontWeight: '700', color: '#F0E8E4'}}>
                      {new Date(day.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                    </h3>
                    
                    {/* Meals */}
                    {day.meals.map((meal, mealIndex) => (
                      <div key={mealIndex} style={{
                        background: 'rgba(0,0,0,0.2)',
                        borderRadius: '16px',
                        padding: '18px',
                        marginBottom: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderLeft: '4px solid #C97C5D'
                      }}>
                        <div>
                          <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '4px'}}>
                            {meal.type}
                          </span>
                          <span style={{fontSize: '15px', fontWeight: '700', color: '#F0E8E4'}}>{meal.name}</span>
                          <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', display: 'block', marginTop: '6px'}}>
                            P: {meal.protein}g • C: {meal.carbs}g • F: {meal.fat}g
                          </span>
                        </div>
                        <div style={{textAlign: 'right'}}>
                          <span style={{fontSize: '18px', fontWeight: '800', color: '#C97C5D', display: 'block'}}>{meal.calories}</span>
                          <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase'}}>cal</span>
                        </div>
                      </div>
                    ))}

                    {/* Snacks */}
                    {day.snacks.length > 0 && (
                      <div style={{marginTop: '14px', paddingTop: '14px', borderTop: '1px solid rgba(240,232,228,0.1)'}}>
                        <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', display: 'block', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '1px'}}>Snacks</span>
                        <div style={{display: 'flex', gap: '12px', flexWrap: 'wrap'}}>
                          {day.snacks.map((snack, snackIndex) => (
                            <div key={snackIndex} style={{
                              background: 'rgba(0,0,0,0.2)',
                              borderRadius: '14px',
                              padding: '14px 18px',
                              flex: '1',
                              minWidth: '150px'
                            }}>
                              <span style={{fontSize: '13px', fontWeight: '600', color: '#F0E8E4', display: 'block'}}>{snack.name}</span>
                              <span style={{fontSize: '12px', color: '#2E86AB', fontWeight: '600'}}>{snack.calories} cal</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Daily Totals */}
                    <div style={{
                      marginTop: '18px',
                      paddingTop: '18px',
                      borderTop: '1px solid rgba(240,232,228,0.1)',
                      display: 'flex',
                      justifyContent: 'space-around'
                    }}>
                      {[
                        { label: 'Calories', value: day.meals.reduce((sum, m) => sum + m.calories, 0) + day.snacks.reduce((sum, s) => sum + s.calories, 0), color: '#C97C5D' },
                        { label: 'Protein', value: day.meals.reduce((sum, m) => sum + m.protein, 0) + day.snacks.reduce((sum, s) => sum + s.protein, 0) + 'g', color: '#2E86AB' },
                        { label: 'Carbs', value: day.meals.reduce((sum, m) => sum + m.carbs, 0) + day.snacks.reduce((sum, s) => sum + s.carbs, 0) + 'g', color: '#F0E8E4' },
                        { label: 'Fat', value: day.meals.reduce((sum, m) => sum + m.fat, 0) + day.snacks.reduce((sum, s) => sum + s.fat, 0) + 'g', color: '#C97C5D' }
                      ].map((stat, i) => (
                        <div key={i} style={{textAlign: 'center', background: 'rgba(0,0,0,0.15)', borderRadius: '12px', padding: '12px 16px'}}>
                          <span style={{fontSize: '20px', fontWeight: '800', color: stat.color, display: 'block'}}>{stat.value}</span>
                          <span style={{fontSize: '10px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '0.5px'}}>{stat.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== CYCLE VIEW ==================== */}
        {activeView === 'cycle' && (
          <div style={{animation: 'slideIn 0.4s ease'}}>
            <div style={{display: 'flex', alignItems: 'center', marginBottom: '24px'}}>
              <span style={{width: '4px', height: '28px', background: 'linear-gradient(180deg, #C97C5D, #2E86AB)', borderRadius: '2px', marginRight: '12px'}}></span>
              <h2 style={{fontSize: '22px', fontWeight: '800', margin: 0, color: '#554640'}}>Cycle-Synced Training</h2>
            </div>
            
            {/* Not Tracking State */}
            {userProfile.cycleTracking?.status !== 'tracking' && (
              <div style={{
                background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                borderRadius: '24px',
                padding: '48px',
                textAlign: 'center',
                boxShadow: '0 10px 40px rgba(85, 70, 64, 0.3)'
              }}>
                <span style={{fontSize: '72px', display: 'block', marginBottom: '24px'}}>🌙</span>
                <h3 style={{margin: '0 0 12px', fontSize: '22px', fontWeight: '700', color: '#F0E8E4'}}>
                  {userProfile.cycleTracking?.status === 'not_applicable' 
                    ? 'Cycle Tracking Not Applicable' 
                    : 'Cycle Tracking Not Enabled'}
                </h3>
                <p style={{margin: '0 0 28px', color: 'rgba(240,232,228,0.6)', fontSize: '14px', maxWidth: '400px', marginLeft: 'auto', marginRight: 'auto', lineHeight: '1.6'}}>
                  {userProfile.cycleTracking?.status === 'not_applicable'
                    ? 'Workout plans use standard periodization without cycle-based adjustments.'
                    : 'Enable cycle tracking in your profile to optimize workouts based on your menstrual cycle phases.'}
                </p>
                <button
                  className="action-btn"
                  onClick={() => setShowProfile(true)}
                  style={{
                    padding: '16px 32px',
                    background: 'linear-gradient(135deg, #C97C5D 0%, #a5644a 100%)',
                    border: 'none',
                    borderRadius: '16px',
                    color: '#F0E8E4',
                    fontSize: '15px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: '0 8px 24px rgba(201, 124, 93, 0.4)'
                  }}
                >
                  {userProfile.cycleTracking?.status === 'not_applicable' ? 'Change in Profile' : 'Enable in Profile'}
                </button>
              </div>
            )}

            {userProfile.cycleTracking?.status === 'tracking' && (
              <>
                {/* Current Phase Card */}
                {currentPhase && (
                  <div style={{
                    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                    border: `2px solid ${CYCLE_PHASES[currentPhase].color}60`,
                    borderRadius: '28px',
                    padding: '32px',
                    marginBottom: '24px',
                    boxShadow: '0 15px 50px rgba(85, 70, 64, 0.35)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    <div className="blob float-animation" style={{position: 'absolute', top: '-30px', right: '30px', width: '100px', height: '100px', background: `${CYCLE_PHASES[currentPhase].color}20`, borderRadius: '50%'}}></div>
                    <div style={{display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '24px', position: 'relative', zIndex: 1}}>
                      <span style={{fontSize: '60px', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.3))'}}>{CYCLE_PHASES[currentPhase].icon}</span>
                      <div>
                        <span style={{
                          display: 'inline-block',
                          padding: '6px 16px',
                          background: CYCLE_PHASES[currentPhase].color,
                          color: '#1a1a1a',
                          borderRadius: '20px',
                          fontSize: '12px',
                          fontWeight: '800',
                          marginBottom: '8px',
                          boxShadow: `0 4px 15px ${CYCLE_PHASES[currentPhase].color}50`
                        }}>
                          DAY {currentCycleDay}
                        </span>
                        <h3 style={{margin: 0, fontSize: '28px', fontWeight: '800', color: CYCLE_PHASES[currentPhase].color}}>
                          {CYCLE_PHASES[currentPhase].name} Phase
                        </h3>
                        <p style={{margin: '8px 0 0', color: 'rgba(240,232,228,0.7)', fontSize: '14px'}}>
                          {CYCLE_PHASES[currentPhase].description}
                        </p>
                      </div>
                    </div>
                    
                    {/* Phase Recommendations */}
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px'}}>
                      {[
                        { icon: '🏋️', title: 'Exercise', text: CYCLE_PHASES[currentPhase].recommendations.exercise },
                        { icon: '🥗', title: 'Nutrition', text: CYCLE_PHASES[currentPhase].recommendations.nutrition },
                        { icon: '😴', title: 'Recovery', text: CYCLE_PHASES[currentPhase].recommendations.recovery }
                      ].map((rec, i) => (
                        <div key={i} className="hover-lift" style={{
                          background: 'rgba(0,0,0,0.25)',
                          borderRadius: '18px',
                          padding: '18px',
                          borderLeft: `3px solid ${CYCLE_PHASES[currentPhase].color}80`
                        }}>
                          <span style={{fontSize: '26px', display: 'block', marginBottom: '10px'}}>{rec.icon}</span>
                          <span style={{fontSize: '11px', fontWeight: '700', color: 'rgba(240,232,228,0.5)', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px'}}>
                            {rec.title}
                          </span>
                          <span style={{fontSize: '13px', color: 'rgba(240,232,228,0.85)', lineHeight: '1.5'}}>
                            {rec.text}
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    {/* Intensity/Volume indicators */}
                    <div style={{display: 'flex', gap: '32px', marginTop: '28px', justifyContent: 'center'}}>
                      <div style={{textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '16px 28px'}}>
                        <span style={{
                          fontSize: '36px', 
                          fontWeight: '800', 
                          color: CYCLE_PHASES[currentPhase].intensityMultiplier >= 1 ? '#2E86AB' : '#C97C5D'
                        }}>
                          {Math.round(CYCLE_PHASES[currentPhase].intensityMultiplier * 100)}%
                        </span>
                        <span style={{display: 'block', fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '4px'}}>Intensity</span>
                      </div>
                      <div style={{textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '16px 28px'}}>
                        <span style={{
                          fontSize: '36px', 
                          fontWeight: '800', 
                          color: CYCLE_PHASES[currentPhase].volumeMultiplier >= 1 ? '#2E86AB' : '#C97C5D'
                        }}>
                          {Math.round(CYCLE_PHASES[currentPhase].volumeMultiplier * 100)}%
                        </span>
                        <span style={{display: 'block', fontSize: '11px', color: 'rgba(240,232,228,0.5)', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '4px'}}>Volume</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* All Phases Overview */}
                <h3 style={{fontSize: '16px', fontWeight: '700', marginBottom: '16px', color: '#554640', display: 'flex', alignItems: 'center', gap: '10px'}}>
                  <span style={{width: '3px', height: '18px', background: '#C97C5D', borderRadius: '2px'}}></span>
                  All Phases
                </h3>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px'}}>
                  {Object.entries(CYCLE_PHASES).map(([key, phase]) => (
                    <div
                      key={key}
                      className="hover-lift"
                      style={{
                        background: currentPhase === key 
                          ? 'linear-gradient(145deg, #554640 0%, #3d332e 100%)'
                          : 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                        border: currentPhase === key ? `2px solid ${phase.color}` : '2px solid transparent',
                        borderRadius: '20px',
                        padding: '20px',
                        position: 'relative',
                        overflow: 'hidden',
                        boxShadow: currentPhase === key ? `0 8px 30px ${phase.color}30` : '0 4px 15px rgba(85, 70, 64, 0.2)'
                      }}
                    >
                      {currentPhase === key && (
                        <span style={{
                          position: 'absolute',
                          top: '12px',
                          right: '12px',
                          background: phase.color,
                          color: '#1a1a1a',
                          padding: '5px 12px',
                          borderRadius: '12px',
                          fontSize: '10px',
                          fontWeight: '800'
                        }}>NOW</span>
                      )}
                      <span style={{fontSize: '32px', display: 'block', marginBottom: '8px'}}>{phase.icon}</span>
                      <span style={{fontWeight: '600', fontSize: '15px', color: phase.color}}>{phase.name}</span>
                      <span style={{display: 'block', fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '4px'}}>
                        Days {phase.days[0]}–{phase.days[1]}
                      </span>
                      <div style={{display: 'flex', gap: '12px', marginTop: '12px'}}>
                        <span style={{fontSize: '11px', color: 'rgba(255,255,255,0.6)'}}>
                          ⚡ {Math.round(phase.intensityMultiplier * 100)}%
                        </span>
                        <span style={{fontSize: '11px', color: 'rgba(255,255,255,0.6)'}}>
                          📊 {Math.round(phase.volumeMultiplier * 100)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Edit Settings Link */}
                <button
                  onClick={() => setShowProfile(true)}
                  style={{
                    width: '100%',
                    marginTop: '24px',
                    padding: '16px',
                    background: 'rgba(255,255,255,0.06)',
                    border: 'none',
                    borderRadius: '12px',
                    color: 'rgba(255,255,255,0.6)',
                    fontSize: '14px',
                    cursor: 'pointer'
                  }}
                >
                  ⚙️ Edit Cycle Settings in Profile
                </button>
              </>
            )}
          </div>
        )}

        {activeView === 'plan' && (
          <div style={styles.planView}>
            <div style={styles.planHeader}>
              <h2 style={styles.sectionTitle}>90-DAY WORKOUT PLAN</h2>
              {canGenerateNewPlan && (
                <button
                  onClick={() => setShowPlanGenerator(true)}
                  style={styles.generatePlanBtn}
                  className="action-btn"
                >
                  {activePlan ? '+ NEW PLAN' : '+ GENERATE PLAN'}
                </button>
              )}
            </div>

            {activePlan ? (
              <>
                {/* Plan Overview */}
                <div style={styles.planOverview}>
                  <div style={styles.planOverviewLeft}>
                    <div style={styles.planGoalBadge}>
                      <span style={styles.planGoalIcon}>
                        {FITNESS_GOALS.find(g => g.value === activePlan.goal)?.icon}
                      </span>
                      <span style={styles.planGoalText}>{activePlan.goalLabel}</span>
                    </div>
                    <div style={styles.planMeta}>
                      <span>{activePlan.daysPerWeek} days/week</span>
                      <span style={styles.planMetaDivider}>•</span>
                      <span>{activePlan.experienceLevel}</span>
                      {activePlan.cycleTrackingEnabled && (
                        <>
                          <span style={styles.planMetaDivider}>•</span>
                          <span style={{color: '#FF6B9D'}}>🌙 Cycle-Synced</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div style={styles.planOverviewRight}>
                    <div style={styles.planDaysRemaining}>
                      <span style={styles.planDaysNumber}>{planDaysRemaining}</span>
                      <span style={styles.planDaysLabel}>DAYS LEFT</span>
                    </div>
                    {planCompletionStats && (
                      <div style={styles.planProgress}>
                        <div style={styles.planProgressBar}>
                          <div 
                            style={{
                              ...styles.planProgressFill,
                              width: `${planCompletionStats.percentage}%`
                            }}
                          />
                        </div>
                        <span style={styles.planProgressText}>
                          {planCompletionStats.completed}/{planCompletionStats.total} workouts ({planCompletionStats.percentage}%)
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Week Selector */}
                <div style={styles.weekSelector}>
                  <button
                    onClick={() => setSelectedPlanWeek(Math.max(1, selectedPlanWeek - 1))}
                    style={styles.weekNavBtn}
                    disabled={selectedPlanWeek === 1}
                  >
                    ◀
                  </button>
                  <div style={styles.weekIndicators}>
                    {activePlan.weeks.map((week, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedPlanWeek(i + 1)}
                        style={{
                          ...styles.weekDot,
                          background: selectedPlanWeek === i + 1 ? '#4DFFB8' : 
                            week.days.every(d => d.type === 'rest' || d.completed) ? '#4DFFB8' : '#333',
                          opacity: selectedPlanWeek === i + 1 ? 1 : 0.6
                        }}
                        title={`Week ${i + 1} - ${week.phase}`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => setSelectedPlanWeek(Math.min(13, selectedPlanWeek + 1))}
                    style={styles.weekNavBtn}
                    disabled={selectedPlanWeek === 13}
                  >
                    ▶
                  </button>
                </div>

                {/* Current Week Display */}
                {activePlan.weeks[selectedPlanWeek - 1] && (
                  <div style={styles.weekDisplay}>
                    <div style={styles.weekHeader}>
                      <h3 style={styles.weekTitle}>WEEK {selectedPlanWeek}</h3>
                      <span style={{
                        ...styles.phaseBadge,
                        background: activePlan.weeks[selectedPlanWeek - 1].phase === 'Foundation' ? '#4D8CFF' :
                          activePlan.weeks[selectedPlanWeek - 1].phase === 'Building' ? '#FFD54D' :
                          activePlan.weeks[selectedPlanWeek - 1].phase === 'Peak' ? '#FF4D4D' : '#4DFFB8'
                      }}>
                        {activePlan.weeks[selectedPlanWeek - 1].phase}
                      </span>
                    </div>
                    
                    <div style={styles.weekDays}>
                      {activePlan.weeks[selectedPlanWeek - 1].days.map((day, dayIndex) => (
                        <div
                          key={dayIndex}
                          onClick={() => day.type !== 'rest' && setSelectedPlanDay({ weekIndex: selectedPlanWeek - 1, dayIndex, day })}
                          style={{
                            ...styles.planDayCard,
                            borderLeftColor: day.type === 'rest' ? '#333' :
                              day.type === 'weights' ? '#4DFFB8' :
                              day.type === 'cardio' ? '#FF4D4D' :
                              day.type === 'hiit' ? '#FF4DDB' :
                              day.type === 'yoga' ? '#4DD4FF' : '#FFD54D',
                            opacity: day.completed ? 0.6 : 1,
                            cursor: day.type !== 'rest' ? 'pointer' : 'default'
                          }}
                        >
                          <div style={styles.planDayHeader}>
                            <span style={styles.planDayName}>
                              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIndex]}
                            </span>
                            <span style={styles.planDayDate}>
                              {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                          
                          {/* Cycle Phase Indicator */}
                          {day.cyclePhase && CYCLE_PHASES[day.cyclePhase] && (
                            <div style={{
                              background: `${CYCLE_PHASES[day.cyclePhase].color}20`,
                              color: CYCLE_PHASES[day.cyclePhase].color,
                              padding: '3px 6px',
                              borderRadius: '4px',
                              fontSize: '9px',
                              textAlign: 'center',
                              marginBottom: '4px'
                            }}>
                              {CYCLE_PHASES[day.cyclePhase].icon} Day {day.cycleDay}
                            </div>
                          )}
                          
                          <div style={styles.planDayContent}>
                            <span style={styles.planDayType}>{day.name}</span>
                            {day.type !== 'rest' && (
                              <span style={styles.planDayDuration}>{day.duration} min</span>
                            )}
                            {day.intensityLevel && day.intensityLevel !== 100 && (
                              <span style={{
                                display: 'block',
                                fontSize: '9px',
                                color: day.intensityLevel >= 100 ? '#4DFFB8' : '#FF6B9D',
                                marginTop: '2px'
                              }}>
                                {day.intensityLevel}% intensity
                              </span>
                            )}
                          </div>

                          {day.type === 'weights' && day.exercises && (
                            <div style={styles.planExerciseList}>
                              {day.exercises.slice(0, 4).map((ex, i) => (
                                <span key={i} style={styles.planExerciseItem}>
                                  {ex.name}: {ex.sets}×{ex.targetReps}
                                </span>
                              ))}
                              {day.exercises.length > 4 && (
                                <span style={styles.planExerciseMore}>
                                  +{day.exercises.length - 4} more
                                </span>
                              )}
                            </div>
                          )}

                          {day.type === 'hiit' && (
                            <div style={styles.planExerciseList}>
                              <span style={styles.planExerciseItem}>{day.rounds} rounds</span>
                            </div>
                          )}

                          {day.type !== 'rest' && (
                            <button
                              onClick={() => markWorkoutCompleted(selectedPlanWeek - 1, dayIndex)}
                              style={{
                                ...styles.completeBtn,
                                background: day.completed ? '#4DFFB8' : 'transparent',
                                color: day.completed ? '#000' : '#4DFFB8'
                              }}
                            >
                              {day.completed ? '✓ LOGGED' : 'VIEW & LOG'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Show message when plan is ending soon */}
                {planDaysRemaining !== null && planDaysRemaining <= 10 && planDaysRemaining > 0 && (
                  <div style={styles.planEndingBanner}>
                    <span style={styles.planEndingIcon}>⚡</span>
                    <div style={styles.planEndingText}>
                      <strong>Plan ending soon!</strong>
                      <p>You can now generate a new plan that builds on your progress.</p>
                    </div>
                    <button
                      onClick={() => setShowPlanGenerator(true)}
                      style={styles.planEndingBtn}
                    >
                      CREATE NEXT PLAN
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div style={styles.noPlanMessage}>
                <span style={styles.noPlanIcon}>📋</span>
                <h3 style={styles.noPlanTitle}>No Active Plan</h3>
                <p style={styles.noPlanText}>
                  Generate a personalized 90-day workout plan based on your goals and experience level.
                </p>
                <button
                  onClick={() => setShowPlanGenerator(true)}
                  style={styles.generatePlanBtnLarge}
                  className="action-btn"
                >
                  GENERATE YOUR PLAN
                </button>
              </div>
            )}
          </div>
        )}

        {activeView === 'progress' && (
          <div style={styles.progressView}>
            <h2 style={styles.sectionTitle}>EXERCISE PROGRESS</h2>
            
            {/* Exercise Selector */}
            <div style={styles.progressControls}>
              <div style={styles.exerciseSelector}>
                <label style={styles.label}>SELECT EXERCISE</label>
                <select
                  value={selectedExercise || ''}
                  onChange={(e) => setSelectedExercise(e.target.value)}
                  style={styles.select}
                >
                  <option value="">Choose an exercise...</option>
                  {allExercises.map(ex => (
                    <option key={ex} value={ex}>{ex}</option>
                  ))}
                </select>
              </div>
              
              <div style={styles.timeRangeSelector}>
                <label style={styles.label}>TIME RANGE</label>
                <div style={styles.timeRangeBtns}>
                  {[
                    { value: '30', label: '30D' },
                    { value: '60', label: '60D' },
                    { value: '90', label: '90D' },
                    { value: 'all', label: 'ALL' }
                  ].map(range => (
                    <button
                      key={range.value}
                      onClick={() => setProgressTimeRange(range.value)}
                      style={{
                        ...styles.timeRangeBtn,
                        background: progressTimeRange === range.value ? '#4DFFB8' : '#1a1a1a',
                        color: progressTimeRange === range.value ? '#000' : '#666'
                      }}
                    >
                      {range.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {selectedExercise && exerciseProgressData.length > 0 ? (
              <>
                {/* Progress Stats Cards */}
                {progressStats && (
                  <div style={styles.progressStatsGrid}>
                    <div style={styles.progressStatCard}>
                      <span style={styles.progressStatLabel}>STARTING</span>
                      <span style={styles.progressStatValue}>{progressStats.startWeight} kg</span>
                    </div>
                    <div style={styles.progressStatCard}>
                      <span style={styles.progressStatLabel}>CURRENT</span>
                      <span style={styles.progressStatValue}>{progressStats.currentWeight} kg</span>
                    </div>
                    <div style={{
                      ...styles.progressStatCard,
                      borderColor: progressStats.weightGain >= 0 ? '#4DFFB8' : '#FF4D4D'
                    }}>
                      <span style={styles.progressStatLabel}>PROGRESS</span>
                      <span style={{
                        ...styles.progressStatValue,
                        color: progressStats.weightGain >= 0 ? '#4DFFB8' : '#FF4D4D'
                      }}>
                        {progressStats.weightGain >= 0 ? '+' : ''}{progressStats.weightGain} kg
                      </span>
                      <span style={{
                        ...styles.progressStatPercent,
                        color: progressStats.weightGain >= 0 ? '#4DFFB8' : '#FF4D4D'
                      }}>
                        ({progressStats.percentGain}%)
                      </span>
                    </div>
                    <div style={styles.progressStatCard}>
                      <span style={styles.progressStatLabel}>PERSONAL BEST</span>
                      <span style={{...styles.progressStatValue, color: '#FFD54D'}}>{progressStats.maxWeight} kg</span>
                    </div>
                  </div>
                )}

                {/* Weight Progress Chart */}
                <div style={styles.chartContainer}>
                  <h3 style={styles.chartTitle}>WEIGHT PROGRESSION</h3>
                  <div style={styles.chartWrapper}>
                    <ResponsiveContainer width="100%" height={280}>
                      <AreaChart data={exerciseProgressData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                        <defs>
                          <linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4DFFB8" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#4DFFB8" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                        <XAxis 
                          dataKey="dateStr" 
                          stroke="#666"
                          tick={{ fill: '#666', fontSize: 11 }}
                          axisLine={{ stroke: '#333' }}
                        />
                        <YAxis 
                          stroke="#666"
                          tick={{ fill: '#666', fontSize: 11 }}
                          axisLine={{ stroke: '#333' }}
                          domain={['dataMin - 5', 'dataMax + 5']}
                          tickFormatter={(value) => `${value}kg`}
                        />
                        <Tooltip 
                          contentStyle={{
                            background: '#111',
                            border: '1px solid #4DFFB8',
                            borderRadius: 0,
                            fontFamily: '"Space Mono", monospace'
                          }}
                          labelStyle={{ color: '#fff' }}
                          formatter={(value, name) => [`${value} kg`, 'Weight']}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="weight" 
                          stroke="#4DFFB8" 
                          strokeWidth={2}
                          fill="url(#weightGradient)"
                          dot={{ fill: '#4DFFB8', strokeWidth: 0, r: 4 }}
                          activeDot={{ r: 6, fill: '#4DFFB8', stroke: '#fff', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Volume Chart */}
                <div style={styles.chartContainer}>
                  <h3 style={styles.chartTitle}>VOLUME (SETS × REPS × WEIGHT)</h3>
                  <div style={styles.chartWrapper}>
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={exerciseProgressData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                        <XAxis 
                          dataKey="dateStr" 
                          stroke="#666"
                          tick={{ fill: '#666', fontSize: 11 }}
                          axisLine={{ stroke: '#333' }}
                        />
                        <YAxis 
                          stroke="#666"
                          tick={{ fill: '#666', fontSize: 11 }}
                          axisLine={{ stroke: '#333' }}
                        />
                        <Tooltip 
                          contentStyle={{
                            background: '#111',
                            border: '1px solid #FF4DDB',
                            borderRadius: 0,
                            fontFamily: '"Space Mono", monospace'
                          }}
                          labelStyle={{ color: '#fff' }}
                          formatter={(value, name) => [`${value} kg total`, 'Volume']}
                        />
                        <Bar 
                          dataKey="volume" 
                          fill="#FF4DDB"
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Session History Table */}
                <div style={styles.sessionHistory}>
                  <h3 style={styles.chartTitle}>SESSION HISTORY</h3>
                  <div style={styles.sessionTable}>
                    <div style={styles.sessionTableHeader}>
                      <span>DATE</span>
                      <span>WEIGHT</span>
                      <span>SETS</span>
                      <span>REPS</span>
                      <span>VOLUME</span>
                    </div>
                    {[...exerciseProgressData].reverse().map((session, i) => (
                      <div 
                        key={i} 
                        style={{
                          ...styles.sessionTableRow,
                          background: i === 0 ? 'rgba(77, 255, 184, 0.1)' : 'transparent'
                        }}
                      >
                        <span>{session.dateStr}</span>
                        <span style={styles.sessionWeight}>{session.weight} kg</span>
                        <span>{session.sets}</span>
                        <span>{session.reps}</span>
                        <span style={styles.sessionVolume}>{session.volume}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : selectedExercise ? (
              <div style={styles.noDataMessage}>
                <span style={styles.noDataIcon}>◎</span>
                <p>No data found for {selectedExercise} in the selected time range.</p>
                <p style={styles.noDataHint}>Try selecting a different time range or log more workouts.</p>
              </div>
            ) : (
              <div style={styles.noDataMessage}>
                <span style={styles.noDataIcon}>▬</span>
                <p>Select an exercise above to view your progress over time.</p>
                <p style={styles.noDataHint}>Track your strength gains with detailed charts and statistics.</p>
              </div>
            )}
          </div>
        )}

        {activeView === 'history' && (
          <div style={styles.historyView}>
            <h2 style={styles.sectionTitle}>WORKOUT HISTORY</h2>
            <div style={styles.workoutList}>
              {workouts.map((workout, index) => (
                <div
                  key={workout.id}
                  className="workout-card"
                  onClick={() => setSelectedWorkout(workout)}
                  style={{
                    ...styles.workoutCard,
                    borderLeftColor: WORKOUT_TYPES[workout.type]?.color || '#fff',
                    animationDelay: `${index * 0.05}s`
                  }}
                >
                  <div style={styles.workoutCardLeft}>
                    <span style={{
                      ...styles.workoutIcon,
                      color: WORKOUT_TYPES[workout.type]?.color
                    }}>
                      {WORKOUT_TYPES[workout.type]?.icon}
                    </span>
                    <div style={styles.workoutInfo}>
                      <span style={styles.workoutType}>
                        {WORKOUT_TYPES[workout.type]?.name}
                        {workout.type === 'cardio' && workout.cardioType && (
                          <span style={styles.cardioSubtype}>
                            {' '}— {CARDIO_TYPES.find(c => c.value === workout.cardioType)?.label || workout.cardioType}
                          </span>
                        )}
                        {workout.wasCustomWorkout && (
                          <span style={{color: '#FFD54D', fontSize: '10px', marginLeft: '8px'}}>
                            🔄 (was {workout.originalPlanWorkout})
                          </span>
                        )}
                      </span>
                      <span style={styles.workoutDate}>
                        {new Date(workout.date).toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric'
                        })}
                        {workout.fromPlan && !workout.wasCustomWorkout && (
                          <span style={{color: '#4DFFB8', marginLeft: '6px'}}>📋</span>
                        )}
                      </span>
                    </div>
                  </div>
                  <div style={styles.workoutCardRight}>
                    <span style={styles.workoutDuration}>{workout.duration} min</span>
                    <div style={styles.intensityBar}>
                      {[1,2,3,4,5].map(i => (
                        <div
                          key={i}
                          style={{
                            ...styles.intensitySegment,
                            background: i <= workout.intensity ? WORKOUT_TYPES[workout.type]?.color : '#333'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeView === 'stats' && (
          <div style={styles.statsView}>
            <h2 style={styles.sectionTitle}>STATISTICS</h2>
            
            {/* Workout type breakdown */}
            <div style={styles.breakdownSection}>
              <h3 style={styles.breakdownTitle}>BY TYPE</h3>
              <div style={styles.breakdownGrid}>
                {Object.entries(WORKOUT_TYPES).map(([key, type]) => {
                  const count = workouts.filter(w => w.type === key).length;
                  const totalDur = workouts.filter(w => w.type === key).reduce((sum, w) => sum + w.duration, 0);
                  return (
                    <div key={key} style={styles.breakdownCard}>
                      <div style={{...styles.breakdownIcon, color: type.color}}>{type.icon}</div>
                      <div style={styles.breakdownInfo}>
                        <span style={styles.breakdownName}>{type.name}</span>
                        <span style={styles.breakdownCount}>{count} workouts</span>
                        <span style={styles.breakdownTime}>{totalDur} min total</span>
                      </div>
                      <div style={{
                        ...styles.breakdownBar,
                        width: `${(count / Math.max(workouts.length, 1)) * 100}%`,
                        background: type.color
                      }} />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Weekly summary */}
            <div style={styles.weeklySummary}>
              <h3 style={styles.breakdownTitle}>THIS WEEK</h3>
              <div style={styles.weekGrid}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => {
                  const dayWorkouts = workouts.filter(w => {
                    const d = new Date(w.date);
                    return d.getDay() === (i + 1) % 7;
                  });
                  return (
                    <div key={day} style={styles.weekDay}>
                      <span style={styles.weekDayLabel}>{day}</span>
                      <div style={{
                        ...styles.weekDayIndicator,
                        background: dayWorkouts.length > 0 ? '#4DFFB8' : '#333',
                        boxShadow: dayWorkouts.length > 0 ? '0 0 10px #4DFFB8' : 'none'
                      }}>
                        {dayWorkouts.length > 0 && dayWorkouts.length}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Plan Generator Modal */}
      {showPlanGenerator && (
        <div style={styles.modalOverlay} onClick={() => setShowPlanGenerator(false)}>
          <div style={{...styles.modal, maxWidth: '700px'}} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>
                {activePlan ? 'CREATE NEW PLAN' : 'GENERATE 90-DAY PLAN'}
              </h2>
              <button onClick={() => setShowPlanGenerator(false)} style={styles.closeBtn}>×</button>
            </div>

            <div style={styles.modalContent}>
              {/* Previous Plan Summary (if exists) */}
              {activePlan && (
                <div style={styles.previousPlanSummary}>
                  <h3 style={styles.previousPlanTitle}>📊 Previous Plan Results</h3>
                  <div style={styles.previousPlanStats}>
                    <div style={styles.previousPlanStat}>
                      <span style={styles.previousPlanStatValue}>
                        {planCompletionStats?.completed || 0}
                      </span>
                      <span style={styles.previousPlanStatLabel}>Workouts Completed</span>
                    </div>
                    <div style={styles.previousPlanStat}>
                      <span style={styles.previousPlanStatValue}>
                        {planCompletionStats?.percentage || 0}%
                      </span>
                      <span style={styles.previousPlanStatLabel}>Completion Rate</span>
                    </div>
                    <div style={styles.previousPlanStat}>
                      <span style={styles.previousPlanStatValue}>
                        {activePlan.goalLabel}
                      </span>
                      <span style={styles.previousPlanStatLabel}>Previous Goal</span>
                    </div>
                  </div>
                  <p style={styles.previousPlanNote}>
                    Your new plan will build on your progress. Update your goals below if needed.
                  </p>
                </div>
              )}

              {/* Goal Selection */}
              <div style={styles.formGroup}>
                <label style={styles.label}>YOUR GOAL</label>
                <div style={styles.goalGrid}>
                  {FITNESS_GOALS.map(goal => (
                    <button
                      key={goal.value}
                      onClick={() => setPlanConfig(prev => ({ ...prev, goal: goal.value }))}
                      style={{
                        ...styles.goalBtn,
                        borderColor: planConfig.goal === goal.value ? '#4DFFB8' : '#333',
                        background: planConfig.goal === goal.value ? 'rgba(77, 255, 184, 0.15)' : 'transparent'
                      }}
                    >
                      <span style={styles.goalIcon}>{goal.icon}</span>
                      <span style={styles.goalLabel}>{goal.label}</span>
                      <span style={styles.goalDesc}>{goal.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Experience Level */}
              <div style={styles.formGroup}>
                <label style={styles.label}>EXPERIENCE LEVEL</label>
                <div style={styles.experienceGrid}>
                  {EXPERIENCE_LEVELS.map(level => (
                    <button
                      key={level.value}
                      onClick={() => setPlanConfig(prev => ({ ...prev, experienceLevel: level.value }))}
                      style={{
                        ...styles.experienceBtn,
                        borderColor: planConfig.experienceLevel === level.value ? '#4DFFB8' : '#333',
                        background: planConfig.experienceLevel === level.value ? 'rgba(77, 255, 184, 0.15)' : 'transparent'
                      }}
                    >
                      <span style={styles.experienceLabel}>{level.label}</span>
                      <span style={styles.experienceDesc}>{level.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Days Per Week */}
              <div style={styles.formGroup}>
                <label style={styles.label}>TRAINING DAYS PER WEEK</label>
                <div style={styles.daysGrid}>
                  {DAYS_PER_WEEK.map(days => (
                    <button
                      key={days}
                      onClick={() => setPlanConfig(prev => ({ ...prev, daysPerWeek: days }))}
                      style={{
                        ...styles.daysBtn,
                        borderColor: planConfig.daysPerWeek === days ? '#4DFFB8' : '#333',
                        background: planConfig.daysPerWeek === days ? '#4DFFB8' : 'transparent',
                        color: planConfig.daysPerWeek === days ? '#000' : '#fff'
                      }}
                    >
                      {days}
                    </button>
                  ))}
                </div>
              </div>

              {/* Start Date */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>START DATE</label>
                  <input
                    type="date"
                    value={planConfig.startDate}
                    onChange={e => setPlanConfig(prev => ({ ...prev, startDate: e.target.value }))}
                    style={styles.input}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>END DATE (90 DAYS)</label>
                  <input
                    type="text"
                    value={new Date(new Date(planConfig.startDate).getTime() + 90 * 86400000).toLocaleDateString('en-US', { 
                      month: 'long', 
                      day: 'numeric',
                      year: 'numeric'
                    })}
                    style={{...styles.input, background: '#0a0a0a'}}
                    disabled
                  />
                </div>
              </div>

              {/* Notes */}
              <div style={styles.formGroup}>
                <label style={styles.label}>NOTES (OPTIONAL)</label>
                <textarea
                  value={planConfig.notes}
                  onChange={e => setPlanConfig(prev => ({ ...prev, notes: e.target.value }))}
                  style={styles.textarea}
                  placeholder="Any injuries, preferences, or notes for your plan..."
                  rows={2}
                />
              </div>

              {/* Cycle Tracking Indicator */}
              {cycleTrackingEnabled && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: 'rgba(255, 107, 157, 0.1)',
                  border: '1px solid #FF6B9D',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  marginBottom: '16px'
                }}>
                  <span style={{fontSize: '24px'}}>🌙</span>
                  <div>
                    <strong style={{color: '#FF6B9D'}}>Cycle-Synced Plan</strong>
                    <p style={{margin: '2px 0 0', fontSize: '12px', color: '#999'}}>
                      Workouts will auto-adjust based on your cycle phase
                    </p>
                  </div>
                </div>
              )}

              {/* Cycle Adjustments Preview */}
              {cycleTrackingEnabled && (
                <div style={{
                  background: '#0a0a0a',
                  border: '1px solid #222',
                  padding: '16px',
                  borderRadius: '8px',
                  marginBottom: '16px'
                }}>
                  <h4 style={{margin: '0 0 12px', fontSize: '10px', letterSpacing: '2px', color: '#666'}}>
                    CYCLE ADJUSTMENTS
                  </h4>
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px'}}>
                    {Object.entries(CYCLE_PHASES).map(([key, phase]) => (
                      <div key={key} style={{
                        textAlign: 'center',
                        padding: '10px',
                        border: `1px solid ${phase.color}40`,
                        borderRadius: '6px'
                      }}>
                        <span style={{fontSize: '18px'}}>{phase.icon}</span>
                        <span style={{display: 'block', color: phase.color, fontSize: '10px', fontWeight: 'bold'}}>
                          {phase.name}
                        </span>
                        <span style={{fontSize: '9px', color: phase.intensityMultiplier >= 1 ? '#4DFFB8' : '#FF6B9D'}}>
                          {Math.round(phase.intensityMultiplier * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Plan Preview */}
              <div style={styles.planPreview}>
                <h4 style={styles.planPreviewTitle}>PLAN PREVIEW</h4>
                <div style={styles.planPreviewContent}>
                  <div style={styles.planPreviewPhase}>
                    <span style={styles.phaseLabel}>Weeks 1-4</span>
                    <span style={styles.phaseName}>Foundation</span>
                  </div>
                  <div style={styles.planPreviewPhase}>
                    <span style={styles.phaseLabel}>Weeks 5-8</span>
                    <span style={styles.phaseName}>Building</span>
                  </div>
                  <div style={styles.planPreviewPhase}>
                    <span style={styles.phaseLabel}>Weeks 9-12</span>
                    <span style={styles.phaseName}>Peak</span>
                  </div>
                  <div style={styles.planPreviewPhase}>
                    <span style={styles.phaseLabel}>Week 13</span>
                    <span style={styles.phaseName}>Deload</span>
                  </div>
                </div>
              </div>

              {/* Generate Button */}
              <button 
                onClick={generateWorkoutPlan} 
                style={styles.generateBtn} 
                className="action-btn"
              >
                🚀 GENERATE MY PLAN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Planned Workout Detail & Logging Modal */}
      {selectedPlanDay && (
        <div style={styles.modalOverlay} onClick={() => setSelectedPlanDay(null)}>
          <div style={{...styles.modal, maxWidth: '650px'}} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
                <span style={{
                  fontSize: '32px',
                  color: selectedPlanDay.day.type === 'weights' ? '#4DFFB8' :
                    selectedPlanDay.day.type === 'cardio' ? '#FF4D4D' :
                    selectedPlanDay.day.type === 'hiit' ? '#FF4DDB' :
                    selectedPlanDay.day.type === 'yoga' ? '#4DD4FF' : '#FFD54D'
                }}>
                  {selectedPlanDay.day.type === 'weights' ? '🏋️' :
                   selectedPlanDay.day.type === 'cardio' ? '🏃' :
                   selectedPlanDay.day.type === 'hiit' ? '⚡' :
                   selectedPlanDay.day.type === 'yoga' ? '🧘' : '💪'}
                </span>
                <div>
                  <h2 style={{...styles.modalTitle, margin: 0}}>{selectedPlanDay.day.name}</h2>
                  <span style={{fontSize: '12px', color: '#666'}}>
                    {new Date(selectedPlanDay.day.date).toLocaleDateString('en-US', { 
                      weekday: 'long', month: 'long', day: 'numeric' 
                    })}
                  </span>
                </div>
              </div>
              <button onClick={() => setSelectedPlanDay(null)} style={styles.closeBtn}>×</button>
            </div>

            <div style={styles.modalContent}>
              {/* Workout Stats */}
              <div style={{
                display: 'flex',
                gap: '16px',
                marginBottom: '24px',
                padding: '16px',
                background: '#0a0a0a',
                borderRadius: '8px'
              }}>
                <div style={{textAlign: 'center', flex: 1}}>
                  <span style={{fontSize: '24px', fontWeight: 'bold', color: '#4DFFB8', display: 'block'}}>
                    {selectedPlanDay.day.duration}
                  </span>
                  <span style={{fontSize: '10px', color: '#666'}}>MINUTES</span>
                </div>
                {selectedPlanDay.day.exercises && (
                  <div style={{textAlign: 'center', flex: 1}}>
                    <span style={{fontSize: '24px', fontWeight: 'bold', color: '#fff', display: 'block'}}>
                      {selectedPlanDay.day.exercises.length}
                    </span>
                    <span style={{fontSize: '10px', color: '#666'}}>EXERCISES</span>
                  </div>
                )}
                {selectedPlanDay.day.intensityLevel && (
                  <div style={{textAlign: 'center', flex: 1}}>
                    <span style={{
                      fontSize: '24px', 
                      fontWeight: 'bold', 
                      color: selectedPlanDay.day.intensityLevel >= 100 ? '#4DFFB8' : '#FF6B9D',
                      display: 'block'
                    }}>
                      {selectedPlanDay.day.intensityLevel}%
                    </span>
                    <span style={{fontSize: '10px', color: '#666'}}>INTENSITY</span>
                  </div>
                )}
                {selectedPlanDay.day.rounds && (
                  <div style={{textAlign: 'center', flex: 1}}>
                    <span style={{fontSize: '24px', fontWeight: 'bold', color: '#FF4DDB', display: 'block'}}>
                      {selectedPlanDay.day.rounds}
                    </span>
                    <span style={{fontSize: '10px', color: '#666'}}>ROUNDS</span>
                  </div>
                )}
              </div>

              {/* Cycle Note if applicable */}
              {selectedPlanDay.day.cyclePhase && CYCLE_PHASES[selectedPlanDay.day.cyclePhase] && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: `${CYCLE_PHASES[selectedPlanDay.day.cyclePhase].color}15`,
                  border: `1px solid ${CYCLE_PHASES[selectedPlanDay.day.cyclePhase].color}40`,
                  padding: '12px 16px',
                  borderRadius: '8px',
                  marginBottom: '24px'
                }}>
                  <span style={{fontSize: '24px'}}>{CYCLE_PHASES[selectedPlanDay.day.cyclePhase].icon}</span>
                  <div>
                    <span style={{color: CYCLE_PHASES[selectedPlanDay.day.cyclePhase].color, fontWeight: 'bold', fontSize: '13px'}}>
                      {CYCLE_PHASES[selectedPlanDay.day.cyclePhase].name} Phase (Day {selectedPlanDay.day.cycleDay})
                    </span>
                    <p style={{margin: '4px 0 0', fontSize: '11px', color: '#888'}}>
                      {selectedPlanDay.day.cycleNote}
                    </p>
                  </div>
                </div>
              )}

              {/* Exercises List with Logging */}
              {selectedPlanDay.day.exercises && selectedPlanDay.day.exercises.length > 0 && (
                <div style={{marginBottom: '24px'}}>
                  <h3 style={{fontSize: '12px', letterSpacing: '2px', color: '#666', marginBottom: '12px'}}>
                    EXERCISES — LOG YOUR WEIGHTS
                  </h3>
                  <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                    {selectedPlanDay.day.exercises.map((ex, exIndex) => (
                      <div key={exIndex} style={{
                        background: '#111',
                        border: '1px solid #222',
                        borderRadius: '8px',
                        padding: '16px'
                      }}>
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px'}}>
                          <span style={{fontWeight: 'bold', fontSize: '14px', color: '#fff'}}>{ex.name}</span>
                          <span style={{fontSize: '12px', color: '#4DFFB8'}}>
                            {ex.sets} × {ex.targetReps || ex.reps}
                          </span>
                        </div>
                        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px'}}>
                          <div>
                            <label style={{fontSize: '9px', color: '#666', display: 'block', marginBottom: '4px'}}>SETS</label>
                            <input
                              type="number"
                              placeholder={ex.sets}
                              value={ex.completedSets || ''}
                              onChange={e => updatePlannedExerciseSets(
                                selectedPlanDay.weekIndex, 
                                selectedPlanDay.dayIndex, 
                                exIndex, 
                                parseInt(e.target.value) || 0
                              )}
                              style={{...styles.input, padding: '10px', fontSize: '16px', textAlign: 'center'}}
                            />
                          </div>
                          <div>
                            <label style={{fontSize: '9px', color: '#666', display: 'block', marginBottom: '4px'}}>REPS</label>
                            <input
                              type="number"
                              placeholder={ex.targetReps || ex.reps}
                              value={ex.completedReps || ''}
                              onChange={e => updatePlannedExerciseReps(
                                selectedPlanDay.weekIndex, 
                                selectedPlanDay.dayIndex, 
                                exIndex, 
                                parseInt(e.target.value) || 0
                              )}
                              style={{...styles.input, padding: '10px', fontSize: '16px', textAlign: 'center'}}
                            />
                          </div>
                          <div>
                            <label style={{fontSize: '9px', color: '#666', display: 'block', marginBottom: '4px'}}>WEIGHT (kg)</label>
                            <input
                              type="number"
                              placeholder="0"
                              value={ex.loggedWeight || ''}
                              onChange={e => updatePlannedExerciseWeight(
                                selectedPlanDay.weekIndex, 
                                selectedPlanDay.dayIndex, 
                                exIndex, 
                                parseFloat(e.target.value) || 0
                              )}
                              style={{
                                ...styles.input, 
                                padding: '10px', 
                                fontSize: '16px', 
                                textAlign: 'center',
                                borderColor: ex.loggedWeight ? '#4DFFB8' : '#333'
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Cardio Details */}
              {selectedPlanDay.day.type === 'cardio' && (
                <div style={{
                  background: '#111',
                  border: '1px solid #222',
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '24px'
                }}>
                  <h3 style={{fontSize: '12px', letterSpacing: '2px', color: '#666', marginBottom: '12px'}}>
                    CARDIO SESSION
                  </h3>
                  <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                    <span style={{fontSize: '32px'}}>
                      {CARDIO_TYPES.find(c => c.value === selectedPlanDay.day.cardioType)?.icon || '🏃'}
                    </span>
                    <div>
                      <span style={{fontWeight: 'bold', fontSize: '16px', color: '#fff'}}>
                        {CARDIO_TYPES.find(c => c.value === selectedPlanDay.day.cardioType)?.label || 'Cardio'}
                      </span>
                      <span style={{display: 'block', fontSize: '12px', color: '#4DFFB8'}}>
                        {selectedPlanDay.day.duration} minutes
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* HIIT Details */}
              {selectedPlanDay.day.type === 'hiit' && (
                <div style={{
                  background: '#111',
                  border: '1px solid #222',
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '24px'
                }}>
                  <h3 style={{fontSize: '12px', letterSpacing: '2px', color: '#666', marginBottom: '12px'}}>
                    HIIT SESSION
                  </h3>
                  <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                    <span style={{fontSize: '32px'}}>⚡</span>
                    <div>
                      <span style={{fontWeight: 'bold', fontSize: '16px', color: '#fff'}}>
                        High Intensity Intervals
                      </span>
                      <span style={{display: 'block', fontSize: '12px', color: '#FF4DDB'}}>
                        {selectedPlanDay.day.rounds} rounds • {selectedPlanDay.day.duration} minutes
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Mood Selector */}
              <div style={{marginBottom: '24px'}}>
                <label style={{fontSize: '10px', letterSpacing: '2px', color: '#666', display: 'block', marginBottom: '8px'}}>
                  HOW DID IT FEEL?
                </label>
                <div style={{display: 'flex', gap: '8px'}}>
                  {MOOD_OPTIONS.map(mood => (
                    <button
                      key={mood.value}
                      onClick={() => updatePlannedWorkoutMood(selectedPlanDay.weekIndex, selectedPlanDay.dayIndex, mood.value)}
                      style={{
                        width: '48px',
                        height: '48px',
                        border: '1px solid #333',
                        background: activePlan?.weeks[selectedPlanDay.weekIndex]?.days[selectedPlanDay.dayIndex]?.mood === mood.value 
                          ? '#4DFFB8' : '#1a1a1a',
                        cursor: 'pointer',
                        fontSize: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '8px',
                        transition: 'all 0.2s ease',
                        transform: activePlan?.weeks[selectedPlanDay.weekIndex]?.days[selectedPlanDay.dayIndex]?.mood === mood.value 
                          ? 'scale(1.1)' : 'scale(1)'
                      }}
                      title={mood.label}
                    >
                      {mood.emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div style={{marginBottom: '24px'}}>
                <label style={{fontSize: '10px', letterSpacing: '2px', color: '#666', display: 'block', marginBottom: '8px'}}>
                  NOTES
                </label>
                <textarea
                  value={activePlan?.weeks[selectedPlanDay.weekIndex]?.days[selectedPlanDay.dayIndex]?.notes || ''}
                  onChange={e => updatePlannedWorkoutNotes(selectedPlanDay.weekIndex, selectedPlanDay.dayIndex, e.target.value)}
                  style={{...styles.textarea, minHeight: '80px'}}
                  placeholder="How did the workout go? Any PRs or observations..."
                />
              </div>

              {/* Action Buttons */}
              <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                {/* Show if workout was swapped */}
                {selectedPlanDay.day.swappedWith && (
                  <div style={{
                    padding: '12px 16px',
                    background: 'rgba(255, 213, 77, 0.1)',
                    border: '1px solid #FFD54D',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#FFD54D'
                  }}>
                    🔄 Swapped: {selectedPlanDay.day.swappedWith}
                  </div>
                )}
                
                <div style={{display: 'flex', gap: '12px'}}>
                  {!selectedPlanDay.day.completed ? (
                    <>
                      <button
                        onClick={() => completeAndLogPlannedWorkout(selectedPlanDay.weekIndex, selectedPlanDay.dayIndex)}
                        style={{
                          flex: 2,
                          padding: '16px',
                          background: '#4DFFB8',
                          border: 'none',
                          color: '#000',
                          fontSize: '13px',
                          fontWeight: 'bold',
                          letterSpacing: '1px',
                          cursor: 'pointer',
                          fontFamily: '"Space Mono", monospace',
                          borderRadius: '8px'
                        }}
                      >
                        ✓ LOG THIS WORKOUT
                      </button>
                      <button
                        onClick={() => startCustomWorkoutForPlan(
                          selectedPlanDay.weekIndex, 
                          selectedPlanDay.dayIndex, 
                          selectedPlanDay.day
                        )}
                        style={{
                          flex: 1,
                          padding: '16px',
                          background: 'transparent',
                          border: '1px solid #FFD54D',
                          color: '#FFD54D',
                          fontSize: '11px',
                          fontWeight: 'bold',
                          letterSpacing: '1px',
                          cursor: 'pointer',
                          fontFamily: '"Space Mono", monospace',
                          borderRadius: '8px'
                        }}
                      >
                        🔄 LOG DIFFERENT
                      </button>
                    </>
                  ) : (
                    <div style={{
                      flex: 1,
                      padding: '16px',
                      background: 'rgba(77, 255, 184, 0.2)',
                      border: '1px solid #4DFFB8',
                      color: '#4DFFB8',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      letterSpacing: '2px',
                      textAlign: 'center',
                      borderRadius: '8px'
                    }}>
                      ✓ WORKOUT LOGGED
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Workout for Plan Modal */}
      {showCustomWorkoutForPlan && customWorkoutForPlan && (
        <div style={styles.modalOverlay} onClick={() => {
          setShowCustomWorkoutForPlan(false);
          setCustomWorkoutForPlan(null);
        }}>
          <div style={{...styles.modal, maxWidth: '650px'}} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={{...styles.modalTitle, margin: 0}}>LOG DIFFERENT WORKOUT</h2>
                <span style={{fontSize: '11px', color: '#FFD54D'}}>
                  Replacing: {customWorkoutForPlan.originalDay.name} on {new Date(customWorkoutForPlan.originalDay.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <button onClick={() => {
                setShowCustomWorkoutForPlan(false);
                setCustomWorkoutForPlan(null);
              }} style={styles.closeBtn}>×</button>
            </div>

            <div style={styles.modalContent}>
              {/* Workout Type Selection */}
              <div style={styles.typeSelector}>
                {Object.entries(WORKOUT_TYPES).map(([key, type]) => (
                  <button
                    key={key}
                    className="type-btn"
                    onClick={() => setNewWorkout(prev => ({ ...prev, type: key }))}
                    style={{
                      ...styles.typeBtn,
                      borderColor: newWorkout.type === key ? type.color : '#333',
                      background: newWorkout.type === key ? `${type.color}20` : 'transparent',
                      color: type.color
                    }}
                  >
                    <span style={styles.typeBtnIcon}>{type.icon}</span>
                    <span style={styles.typeBtnLabel}>{type.name}</span>
                  </button>
                ))}
              </div>

              {/* Duration */}
              <div style={styles.formGroup}>
                <label style={styles.label}>DURATION (min)</label>
                <input
                  type="number"
                  value={newWorkout.duration}
                  onChange={e => setNewWorkout(prev => ({ ...prev, duration: parseInt(e.target.value) || 0 }))}
                  style={styles.input}
                />
              </div>

              {/* Cardio Type if cardio selected */}
              {newWorkout.type === 'cardio' && (
                <div style={styles.formGroup}>
                  <label style={styles.label}>CARDIO TYPE</label>
                  <div style={styles.cardioTypeGrid}>
                    {CARDIO_TYPES.map(cardio => (
                      <button
                        key={cardio.value}
                        onClick={() => setNewWorkout(prev => ({ ...prev, cardioType: cardio.value }))}
                        style={{
                          ...styles.cardioTypeBtn,
                          borderColor: newWorkout.cardioType === cardio.value ? '#FF4D4D' : '#333',
                          background: newWorkout.cardioType === cardio.value ? 'rgba(255, 77, 77, 0.15)' : 'transparent'
                        }}
                      >
                        <span style={styles.cardioTypeIcon}>{cardio.icon}</span>
                        <span style={styles.cardioTypeLabel}>{cardio.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Exercises for weights/pilates/yoga/hiit */}
              {['weights', 'pilates', 'yoga', 'hiit'].includes(newWorkout.type) && (
                <div style={styles.exercisesSection}>
                  <label style={styles.label}>EXERCISES</label>
                  
                  {newWorkout.exercises.length > 0 && (
                    <div style={styles.exerciseList}>
                      {newWorkout.exercises.map(ex => (
                        <div key={ex.id} style={styles.exerciseItem}>
                          <div style={{flex: 1}}>
                            <span style={styles.exerciseName}>{ex.name}</span>
                            {ex.notes && <span style={{fontSize: '10px', color: '#888', display: 'block'}}>{ex.notes}</span>}
                          </div>
                          <span style={styles.exerciseDetails}>
                            {ex.sets}×{ex.reps} {ex.weight ? `@ ${ex.weight}lb` : ''}
                          </span>
                          <button
                            onClick={() => removeExercise(ex.id)}
                            style={styles.removeExerciseBtn}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={styles.addExerciseForm}>
                    <input
                      type="text"
                      placeholder="Exercise name"
                      value={newExercise.name}
                      onChange={e => setNewExercise(prev => ({ ...prev, name: e.target.value }))}
                      style={{...styles.input, flex: 2}}
                    />
                    <input
                      type="number"
                      placeholder="Sets"
                      value={newExercise.sets}
                      onChange={e => setNewExercise(prev => ({ ...prev, sets: parseInt(e.target.value) || '' }))}
                      style={{...styles.input, flex: 1}}
                    />
                    <input
                      type="number"
                      placeholder="Reps"
                      value={newExercise.reps}
                      onChange={e => setNewExercise(prev => ({ ...prev, reps: parseInt(e.target.value) || '' }))}
                      style={{...styles.input, flex: 1}}
                    />
                    <input
                      type="number"
                      placeholder="lbs"
                      value={newExercise.weight}
                      onChange={e => setNewExercise(prev => ({ ...prev, weight: parseFloat(e.target.value) || '' }))}
                      style={{...styles.input, flex: 1}}
                    />
                    <button onClick={addExercise} style={styles.addExerciseBtn}>+</button>
                  </div>
                </div>
              )}

              {/* Cardio Segments (Warmup/Cooldown) for custom workout */}
              {['weights', 'pilates', 'yoga', 'hiit'].includes(newWorkout.type) && (
                <div style={styles.exercisesSection}>
                  <label style={styles.label}>CARDIO (WARMUP / COOLDOWN)</label>
                  
                  {newWorkout.cardioSegments && newWorkout.cardioSegments.length > 0 && (
                    <div style={styles.exerciseList}>
                      {newWorkout.cardioSegments.map(segment => (
                        <div key={segment.id} style={{
                          ...styles.exerciseItem,
                          borderLeftColor: segment.type === 'warmup' ? '#FFD54D' : '#4DD4FF'
                        }}>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: segment.type === 'warmup' ? 'rgba(255, 213, 77, 0.2)' : 'rgba(77, 212, 255, 0.2)',
                            color: segment.type === 'warmup' ? '#FFD54D' : '#4DD4FF',
                            borderRadius: '4px',
                            marginRight: '8px'
                          }}>
                            {segment.type === 'warmup' ? '🔥 WARMUP' : '❄️ COOLDOWN'}
                          </span>
                          <span style={styles.exerciseName}>
                            {CARDIO_TYPES.find(c => c.value === segment.cardioType)?.icon}{' '}
                            {CARDIO_TYPES.find(c => c.value === segment.cardioType)?.label}
                          </span>
                          <span style={styles.exerciseDetails}>
                            {segment.duration} min
                            {segment.steps && ` • ${segment.steps} steps`}
                            {segment.distance && ` • ${segment.distance} mi`}
                            {segment.notes && ` • ${segment.notes}`}
                          </span>
                          <button
                            onClick={() => removeCardioSegment(segment.id)}
                            style={styles.removeExerciseBtn}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    padding: '12px',
                    background: '#0a0a0a',
                    borderRadius: '8px'
                  }}>
                    <div style={{display: 'flex', gap: '8px'}}>
                      <select
                        value={newCardioSegment.type}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, type: e.target.value }))}
                        style={{...styles.input, flex: 1}}
                      >
                        <option value="warmup">🔥 Warmup</option>
                        <option value="cooldown">❄️ Cooldown</option>
                      </select>
                      <select
                        value={newCardioSegment.cardioType}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, cardioType: e.target.value }))}
                        style={{...styles.input, flex: 2}}
                      >
                        {CARDIO_TYPES.map(cardio => (
                          <option key={cardio.value} value={cardio.value}>
                            {cardio.icon} {cardio.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        placeholder="Min"
                        value={newCardioSegment.duration}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, duration: parseInt(e.target.value) || 0 }))}
                        style={{...styles.input, width: '70px'}}
                      />
                    </div>
                    <div style={{display: 'flex', gap: '8px'}}>
                      <input
                        type="number"
                        placeholder="Steps"
                        value={newCardioSegment.steps}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, steps: parseInt(e.target.value) || '' }))}
                        style={{...styles.input, flex: 1}}
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Dist (mi)"
                        value={newCardioSegment.distance}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, distance: parseFloat(e.target.value) || '' }))}
                        style={{...styles.input, flex: 1}}
                      />
                      <input
                        type="text"
                        placeholder="Notes"
                        value={newCardioSegment.notes}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, notes: e.target.value }))}
                        style={{...styles.input, flex: 2}}
                      />
                      <button onClick={addCardioSegment} style={styles.addExerciseBtn}>+</button>
                    </div>
                  </div>
                </div>
              )}

              {/* Mood */}
              <div style={styles.formGroup}>
                <label style={styles.label}>HOW DO YOU FEEL?</label>
                <div style={styles.moodSelector}>
                  {MOOD_OPTIONS.map(mood => (
                    <button
                      key={mood.value}
                      onClick={() => setNewWorkout(prev => ({ ...prev, mood: mood.value }))}
                      style={{
                        ...styles.moodBtn,
                        background: newWorkout.mood === mood.value ? '#4DFFB8' : '#1a1a1a',
                        transform: newWorkout.mood === mood.value ? 'scale(1.2)' : 'scale(1)'
                      }}
                      title={mood.label}
                    >
                      {mood.emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div style={styles.formGroup}>
                <label style={styles.label}>NOTES</label>
                <textarea
                  value={newWorkout.notes}
                  onChange={e => setNewWorkout(prev => ({ ...prev, notes: e.target.value }))}
                  style={styles.textarea}
                  placeholder="How did it go? Include any details like warmups, specific weights per set, etc."
                  rows={3}
                />
              </div>

              {/* Save Button */}
              <button onClick={saveCustomWorkoutForPlan} style={styles.saveBtn} className="action-btn">
                ✓ LOG THIS WORKOUT INSTEAD
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Workout Modal */}
      {showNewWorkout && (
        <div style={styles.modalOverlay} onClick={() => setShowNewWorkout(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>LOG WORKOUT</h2>
              <button onClick={() => setShowNewWorkout(false)} style={styles.closeBtn}>×</button>
            </div>

            <div style={styles.modalContent}>
              {/* Workout Type Selection */}
              <div style={styles.typeSelector}>
                {Object.entries(WORKOUT_TYPES).map(([key, type]) => (
                  <button
                    key={key}
                    className="type-btn"
                    onClick={() => setNewWorkout(prev => ({ ...prev, type: key }))}
                    style={{
                      ...styles.typeBtn,
                      borderColor: newWorkout.type === key ? type.color : '#333',
                      background: newWorkout.type === key ? `${type.color}20` : 'transparent',
                      color: type.color
                    }}
                  >
                    <span style={styles.typeBtnIcon}>{type.icon}</span>
                    <span style={styles.typeBtnLabel}>{type.name}</span>
                  </button>
                ))}
              </div>

              {/* Date & Duration */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>DATE</label>
                  <input
                    type="date"
                    value={newWorkout.date}
                    onChange={e => setNewWorkout(prev => ({ ...prev, date: e.target.value }))}
                    style={styles.input}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>DURATION (min)</label>
                  <input
                    type="number"
                    value={newWorkout.duration}
                    onChange={e => setNewWorkout(prev => ({ ...prev, duration: parseInt(e.target.value) || 0 }))}
                    style={styles.input}
                  />
                </div>
              </div>

              {/* Type-specific fields */}
              {newWorkout.type === 'cardio' && (
                <>
                  {/* Cardio Type Selector */}
                  <div style={styles.formGroup}>
                    <label style={styles.label}>CARDIO TYPE</label>
                    <div style={styles.cardioTypeGrid}>
                      {CARDIO_TYPES.map(cardio => (
                        <button
                          key={cardio.value}
                          onClick={() => setNewWorkout(prev => ({ ...prev, cardioType: cardio.value }))}
                          style={{
                            ...styles.cardioTypeBtn,
                            borderColor: newWorkout.cardioType === cardio.value ? '#FF4D4D' : '#333',
                            background: newWorkout.cardioType === cardio.value ? 'rgba(255, 77, 77, 0.15)' : 'transparent'
                          }}
                        >
                          <span style={styles.cardioTypeIcon}>{cardio.icon}</span>
                          <span style={styles.cardioTypeLabel}>{cardio.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>DISTANCE ({WORKOUT_TYPES.cardio.units.distance})</label>
                      <input
                        type="number"
                        step="0.1"
                        value={newWorkout.distance}
                        onChange={e => setNewWorkout(prev => ({ ...prev, distance: parseFloat(e.target.value) || '' }))}
                        style={styles.input}
                        placeholder="Optional"
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>AVG HEART RATE (bpm)</label>
                      <input
                        type="number"
                        value={newWorkout.heartRate}
                        onChange={e => setNewWorkout(prev => ({ ...prev, heartRate: parseInt(e.target.value) || '' }))}
                        style={styles.input}
                        placeholder="Optional"
                      />
                    </div>
                  </div>
                </>
              )}

              {newWorkout.type === 'swimming' && (
                <div style={styles.formRow}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>DISTANCE ({WORKOUT_TYPES.swimming.units.distance})</label>
                    <input
                      type="number"
                      step="0.1"
                      value={newWorkout.distance}
                      onChange={e => setNewWorkout(prev => ({ ...prev, distance: parseFloat(e.target.value) || '' }))}
                      style={styles.input}
                      placeholder="Optional"
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>LAPS</label>
                    <input
                      type="number"
                      value={newWorkout.laps}
                      onChange={e => setNewWorkout(prev => ({ ...prev, laps: parseInt(e.target.value) || '' }))}
                      style={styles.input}
                      placeholder="Optional"
                    />
                  </div>
                </div>
              )}

              {newWorkout.type === 'hiit' && (
                <div style={styles.formGroup}>
                  <label style={styles.label}>ROUNDS</label>
                  <input
                    type="number"
                    value={newWorkout.rounds}
                    onChange={e => setNewWorkout(prev => ({ ...prev, rounds: parseInt(e.target.value) || '' }))}
                    style={styles.input}
                    placeholder="Number of rounds"
                  />
                </div>
              )}

              {/* Exercises Section (for weights, pilates, yoga, hiit) */}
              {['weights', 'pilates', 'yoga', 'hiit'].includes(newWorkout.type) && (
                <div style={styles.exercisesSection}>
                  <label style={styles.label}>EXERCISES</label>
                  
                  {/* Exercise list */}
                  {newWorkout.exercises.length > 0 && (
                    <div style={styles.exerciseList}>
                      {newWorkout.exercises.map(ex => (
                        <div key={ex.id} style={styles.exerciseItem}>
                          <span style={styles.exerciseName}>{ex.name}</span>
                          <span style={styles.exerciseDetails}>
                            {ex.sets}×{ex.reps} {ex.weight && `@ ${ex.weight}kg`}
                          </span>
                          <button
                            onClick={() => removeExercise(ex.id)}
                            style={styles.removeExerciseBtn}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add exercise form */}
                  <div style={styles.addExerciseForm}>
                    <input
                      type="text"
                      placeholder="Exercise name"
                      value={newExercise.name}
                      onChange={e => setNewExercise(prev => ({ ...prev, name: e.target.value }))}
                      style={{...styles.input, flex: 2}}
                    />
                    <input
                      type="number"
                      placeholder="Sets"
                      value={newExercise.sets}
                      onChange={e => setNewExercise(prev => ({ ...prev, sets: parseInt(e.target.value) || '' }))}
                      style={{...styles.input, flex: 1}}
                    />
                    <input
                      type="number"
                      placeholder="Reps"
                      value={newExercise.reps}
                      onChange={e => setNewExercise(prev => ({ ...prev, reps: parseInt(e.target.value) || '' }))}
                      style={{...styles.input, flex: 1}}
                    />
                    {newWorkout.type === 'weights' && (
                      <input
                        type="number"
                        placeholder="kg"
                        value={newExercise.weight}
                        onChange={e => setNewExercise(prev => ({ ...prev, weight: parseFloat(e.target.value) || '' }))}
                        style={{...styles.input, flex: 1}}
                      />
                    )}
                    <button onClick={addExercise} style={styles.addExerciseBtn}>+</button>
                  </div>
                </div>
              )}

              {/* Cardio Segments (Warmup/Cooldown) - for non-cardio workouts */}
              {['weights', 'pilates', 'yoga', 'hiit'].includes(newWorkout.type) && (
                <div style={styles.exercisesSection}>
                  <label style={styles.label}>CARDIO (WARMUP / COOLDOWN)</label>
                  
                  {/* Cardio segments list */}
                  {newWorkout.cardioSegments && newWorkout.cardioSegments.length > 0 && (
                    <div style={styles.exerciseList}>
                      {newWorkout.cardioSegments.map(segment => (
                        <div key={segment.id} style={{
                          ...styles.exerciseItem,
                          borderLeftColor: segment.type === 'warmup' ? '#FFD54D' : '#4DD4FF'
                        }}>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: segment.type === 'warmup' ? 'rgba(255, 213, 77, 0.2)' : 'rgba(77, 212, 255, 0.2)',
                            color: segment.type === 'warmup' ? '#FFD54D' : '#4DD4FF',
                            borderRadius: '4px',
                            marginRight: '8px'
                          }}>
                            {segment.type === 'warmup' ? '🔥 WARMUP' : '❄️ COOLDOWN'}
                          </span>
                          <span style={styles.exerciseName}>
                            {CARDIO_TYPES.find(c => c.value === segment.cardioType)?.icon}{' '}
                            {CARDIO_TYPES.find(c => c.value === segment.cardioType)?.label}
                          </span>
                          <span style={styles.exerciseDetails}>
                            {segment.duration} min
                            {segment.steps && ` • ${segment.steps} steps`}
                            {segment.distance && ` • ${segment.distance} mi`}
                            {segment.notes && ` • ${segment.notes}`}
                          </span>
                          <button
                            onClick={() => removeCardioSegment(segment.id)}
                            style={styles.removeExerciseBtn}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add cardio segment form */}
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    padding: '12px',
                    background: '#0a0a0a',
                    borderRadius: '8px'
                  }}>
                    <div style={{display: 'flex', gap: '8px'}}>
                      <select
                        value={newCardioSegment.type}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, type: e.target.value }))}
                        style={{...styles.input, flex: 1}}
                      >
                        <option value="warmup">🔥 Warmup</option>
                        <option value="cooldown">❄️ Cooldown</option>
                      </select>
                      <select
                        value={newCardioSegment.cardioType}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, cardioType: e.target.value }))}
                        style={{...styles.input, flex: 2}}
                      >
                        {CARDIO_TYPES.map(cardio => (
                          <option key={cardio.value} value={cardio.value}>
                            {cardio.icon} {cardio.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        placeholder="Min"
                        value={newCardioSegment.duration}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, duration: parseInt(e.target.value) || 0 }))}
                        style={{...styles.input, width: '70px'}}
                      />
                    </div>
                    <div style={{display: 'flex', gap: '8px'}}>
                      <input
                        type="number"
                        placeholder="Steps"
                        value={newCardioSegment.steps}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, steps: parseInt(e.target.value) || '' }))}
                        style={{...styles.input, flex: 1}}
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Dist (mi)"
                        value={newCardioSegment.distance}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, distance: parseFloat(e.target.value) || '' }))}
                        style={{...styles.input, flex: 1}}
                      />
                      <input
                        type="text"
                        placeholder="Notes"
                        value={newCardioSegment.notes}
                        onChange={e => setNewCardioSegment(prev => ({ ...prev, notes: e.target.value }))}
                        style={{...styles.input, flex: 2}}
                      />
                      <button onClick={addCardioSegment} style={styles.addExerciseBtn}>+</button>
                    </div>
                  </div>
                </div>
              )}

              {/* Mood & Intensity */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>HOW DO YOU FEEL?</label>
                  <div style={styles.moodSelector}>
                    {MOOD_OPTIONS.map(mood => (
                      <button
                        key={mood.value}
                        onClick={() => setNewWorkout(prev => ({ ...prev, mood: mood.value }))}
                        style={{
                          ...styles.moodBtn,
                          background: newWorkout.mood === mood.value ? '#4DFFB8' : '#1a1a1a',
                          transform: newWorkout.mood === mood.value ? 'scale(1.2)' : 'scale(1)'
                        }}
                        title={mood.label}
                      >
                        {mood.emoji}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>INTENSITY</label>
                  <div style={styles.intensitySelector}>
                    {INTENSITY_OPTIONS.map(int => (
                      <button
                        key={int.value}
                        onClick={() => setNewWorkout(prev => ({ ...prev, intensity: int.value }))}
                        style={{
                          ...styles.intensityBtn,
                          background: newWorkout.intensity >= int.value ? WORKOUT_TYPES[newWorkout.type].color : '#333'
                        }}
                        title={int.label}
                      />
                    ))}
                  </div>
                  <span style={styles.intensityLabel}>
                    {INTENSITY_OPTIONS[newWorkout.intensity - 1]?.label}
                  </span>
                </div>
              </div>

              {/* Notes */}
              <div style={styles.formGroup}>
                <label style={styles.label}>NOTES</label>
                <textarea
                  value={newWorkout.notes}
                  onChange={e => setNewWorkout(prev => ({ ...prev, notes: e.target.value }))}
                  style={styles.textarea}
                  placeholder="How did it go? Any PRs?"
                  rows={3}
                />
              </div>

              {/* Save Button */}
              <button onClick={saveWorkout} style={styles.saveBtn} className="action-btn">
                SAVE WORKOUT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workout Detail Modal */}
      {selectedWorkout && (
        <div style={styles.modalOverlay} onClick={() => setSelectedWorkout(null)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={styles.detailHeader}>
                <span style={{
                  ...styles.detailIcon,
                  color: WORKOUT_TYPES[selectedWorkout.type]?.color
                }}>
                  {WORKOUT_TYPES[selectedWorkout.type]?.icon}
                </span>
                <div>
                  <h2 style={styles.modalTitle}>
                    {WORKOUT_TYPES[selectedWorkout.type]?.name}
                    {selectedWorkout.type === 'cardio' && selectedWorkout.cardioType && (
                      <span style={styles.cardioSubtypeDetail}>
                        {' '}— {CARDIO_TYPES.find(c => c.value === selectedWorkout.cardioType)?.label || selectedWorkout.cardioType}
                      </span>
                    )}
                  </h2>
                  <span style={styles.detailDate}>
                    {new Date(selectedWorkout.date).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              </div>
              <button onClick={() => setSelectedWorkout(null)} style={styles.closeBtn}>×</button>
            </div>

            <div style={styles.modalContent}>
              {/* Swapped workout indicator */}
              {selectedWorkout.wasCustomWorkout && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  background: 'rgba(255, 213, 77, 0.1)',
                  border: '1px solid #FFD54D',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  fontSize: '12px',
                  color: '#FFD54D'
                }}>
                  🔄 Swapped from planned: {selectedWorkout.originalPlanWorkout}
                </div>
              )}
              
              {/* Quick stats */}
              <div style={styles.detailStats}>
                <div style={styles.detailStat}>
                  <span style={styles.detailStatValue}>{selectedWorkout.duration}</span>
                  <span style={styles.detailStatLabel}>minutes</span>
                </div>
                {selectedWorkout.distance && (
                  <div style={styles.detailStat}>
                    <span style={styles.detailStatValue}>{selectedWorkout.distance}</span>
                    <span style={styles.detailStatLabel}>{WORKOUT_TYPES[selectedWorkout.type]?.units?.distance || 'km'}</span>
                  </div>
                )}
                {selectedWorkout.heartRate && (
                  <div style={styles.detailStat}>
                    <span style={styles.detailStatValue}>{selectedWorkout.heartRate}</span>
                    <span style={styles.detailStatLabel}>avg bpm</span>
                  </div>
                )}
                {selectedWorkout.rounds && (
                  <div style={styles.detailStat}>
                    <span style={styles.detailStatValue}>{selectedWorkout.rounds}</span>
                    <span style={styles.detailStatLabel}>rounds</span>
                  </div>
                )}
                {selectedWorkout.laps && (
                  <div style={styles.detailStat}>
                    <span style={styles.detailStatValue}>{selectedWorkout.laps}</span>
                    <span style={styles.detailStatLabel}>laps</span>
                  </div>
                )}
              </div>

              {/* Exercises */}
              {selectedWorkout.exercises && selectedWorkout.exercises.length > 0 && (
                <div style={styles.detailExercises}>
                  <h3 style={styles.detailSectionTitle}>EXERCISES</h3>
                  <div style={styles.exerciseTable}>
                    {selectedWorkout.exercises.map((ex, i) => (
                      <div key={i} style={{
                        ...styles.exerciseRow,
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        gap: '4px'
                      }}>
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                          <span style={styles.exerciseRowName}>{ex.name}</span>
                          <div style={{display: 'flex', gap: '12px'}}>
                            <span style={styles.exerciseRowSets}>{ex.sets} sets</span>
                            <span style={styles.exerciseRowReps}>{ex.reps} reps</span>
                            {ex.weight > 0 && <span style={styles.exerciseRowWeight}>{ex.weight} lbs</span>}
                          </div>
                        </div>
                        {ex.notes && (
                          <span style={{fontSize: '11px', color: '#888', fontStyle: 'italic'}}>
                            {ex.notes}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Cardio Segments */}
              {selectedWorkout.cardioSegments && selectedWorkout.cardioSegments.length > 0 && (
                <div style={styles.detailExercises}>
                  <h3 style={styles.detailSectionTitle}>CARDIO</h3>
                  <div style={styles.exerciseTable}>
                    {selectedWorkout.cardioSegments.map((segment, i) => (
                      <div key={i} style={{
                        ...styles.exerciseRow,
                        borderLeft: `3px solid ${segment.type === 'warmup' ? '#FFD54D' : '#4DD4FF'}`
                      }}>
                        <div style={{display: 'flex', alignItems: 'center', gap: '12px', flex: 1}}>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 8px',
                            background: segment.type === 'warmup' ? 'rgba(255, 213, 77, 0.2)' : 'rgba(77, 212, 255, 0.2)',
                            color: segment.type === 'warmup' ? '#FFD54D' : '#4DD4FF',
                            borderRadius: '4px'
                          }}>
                            {segment.type === 'warmup' ? '🔥 WARMUP' : '❄️ COOLDOWN'}
                          </span>
                          <span style={styles.exerciseRowName}>
                            {CARDIO_TYPES.find(c => c.value === segment.cardioType)?.icon}{' '}
                            {CARDIO_TYPES.find(c => c.value === segment.cardioType)?.label}
                          </span>
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap'}}>
                          <span style={{color: '#4DFFB8', fontWeight: 'bold'}}>{segment.duration} min</span>
                          {segment.steps && (
                            <span style={{fontSize: '12px', color: '#FFD54D'}}>{segment.steps} steps</span>
                          )}
                          {segment.distance && (
                            <span style={{fontSize: '12px', color: '#4DD4FF'}}>{segment.distance} mi</span>
                          )}
                          {segment.notes && (
                            <span style={{fontSize: '11px', color: '#888'}}>{segment.notes}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mood & Intensity */}
              <div style={styles.detailMoodIntensity}>
                <div style={styles.detailMood}>
                  <span style={styles.detailMoodEmoji}>{MOOD_OPTIONS[selectedWorkout.mood - 1]?.emoji}</span>
                  <span style={styles.detailMoodLabel}>{MOOD_OPTIONS[selectedWorkout.mood - 1]?.label}</span>
                </div>
                <div style={styles.detailIntensity}>
                  <span style={styles.detailIntensityLabel}>Intensity</span>
                  <div style={styles.detailIntensityBar}>
                    {[1,2,3,4,5].map(i => (
                      <div
                        key={i}
                        style={{
                          ...styles.detailIntensitySegment,
                          background: i <= selectedWorkout.intensity ? WORKOUT_TYPES[selectedWorkout.type]?.color : '#333'
                        }}
                      />
                    ))}
                  </div>
                  <span style={styles.detailIntensityValue}>
                    {INTENSITY_OPTIONS[selectedWorkout.intensity - 1]?.label}
                  </span>
                </div>
              </div>

              {/* Notes */}
              {selectedWorkout.notes && (
                <div style={styles.detailNotes}>
                  <h3 style={styles.detailSectionTitle}>NOTES</h3>
                  <p style={styles.detailNotesText}>{selectedWorkout.notes}</p>
                </div>
              )}

              {/* Delete button */}
              <button
                onClick={() => deleteWorkout(selectedWorkout.id)}
                style={styles.deleteBtn}
                className="action-btn"
              >
                DELETE WORKOUT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PROFILE MODAL ==================== */}
      {showProfile && (
        <div style={styles.modalOverlay} onClick={() => setShowProfile(false)}>
          <div style={{...styles.modal, maxWidth: '800px', maxHeight: '90vh', overflow: 'auto'}} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
                <span style={{fontSize: '48px'}}>{userProfile.avatar}</span>
                <div>
                  <h2 style={{...styles.modalTitle, margin: 0}}>{userProfile.name || 'Your Profile'}</h2>
                  <span style={{fontSize: '12px', color: '#666'}}>{userProfile.email}</span>
                </div>
              </div>
              <button onClick={() => setShowProfile(false)} style={styles.closeBtn}>×</button>
            </div>

            {/* Profile Tabs */}
            <div style={{display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.02)'}}>
              {[
                { id: 'info', label: '👤 Info' },
                { id: 'measurements', label: '📏 Body' },
                { id: 'goals', label: '🎯 Goals' },
                { id: 'notes', label: '📝 Notes' }
              ].map(tab => (
                <button
                  key={tab.id}
                  className="profile-tab"
                  onClick={() => setProfileTab(tab.id)}
                  style={{
                    flex: 1,
                    padding: '16px',
                    background: profileTab === tab.id ? 'rgba(255,255,255,0.06)' : 'transparent',
                    border: 'none',
                    borderBottom: profileTab === tab.id ? '2px solid #E8636E' : '2px solid transparent',
                    color: profileTab === tab.id ? '#fff' : 'rgba(255,255,255,0.5)',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{padding: '24px'}}>
              {/* Personal Info Tab */}
              {profileTab === 'info' && (
                <div style={{animation: 'slideIn 0.3s ease'}}>
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px'}}>
                    <div>
                      <label style={styles.label}>NAME</label>
                      <input
                        type="text"
                        value={userProfile.name}
                        onChange={e => setUserProfile(prev => ({...prev, name: e.target.value}))}
                        style={styles.input}
                        placeholder="Your name"
                      />
                    </div>
                    <div>
                      <label style={styles.label}>EMAIL</label>
                      <input
                        type="email"
                        value={userProfile.email}
                        onChange={e => setUserProfile(prev => ({...prev, email: e.target.value}))}
                        style={styles.input}
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>

                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '24px'}}>
                    <div>
                      <label style={styles.label}>GENDER</label>
                      <select
                        value={userProfile.gender}
                        onChange={e => setUserProfile(prev => ({...prev, gender: e.target.value}))}
                        style={styles.input}
                      >
                        <option value="">Select...</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="non-binary">Non-binary</option>
                        <option value="prefer-not">Prefer not to say</option>
                      </select>
                    </div>
                    <div>
                      <label style={styles.label}>BIRTHDAY</label>
                      <input
                        type="date"
                        value={userProfile.birthday}
                        onChange={e => setUserProfile(prev => ({...prev, birthday: e.target.value}))}
                        style={styles.input}
                      />
                    </div>
                    <div>
                      <label style={styles.label}>AGE</label>
                      <input
                        type="text"
                        value={calculateAge(userProfile.birthday) ? `${calculateAge(userProfile.birthday)} years` : '—'}
                        style={{...styles.input, background: '#0a0a0a'}}
                        disabled
                      />
                    </div>
                  </div>

                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '16px', marginBottom: '24px'}}>
                    <div>
                      <label style={styles.label}>HEIGHT (ft)</label>
                      <input
                        type="number"
                        value={userProfile.height?.feet || ''}
                        onChange={e => setUserProfile(prev => ({...prev, height: {...prev.height, feet: e.target.value}}))}
                        style={styles.input}
                        placeholder="5"
                      />
                    </div>
                    <div>
                      <label style={styles.label}>HEIGHT (in)</label>
                      <input
                        type="number"
                        value={userProfile.height?.inches || ''}
                        onChange={e => setUserProfile(prev => ({...prev, height: {...prev.height, inches: e.target.value}}))}
                        style={styles.input}
                        placeholder="6"
                      />
                    </div>
                    <div>
                      <label style={styles.label}>WEIGHT ({userProfile.weightUnit})</label>
                      <input
                        type="number"
                        value={userProfile.currentWeight}
                        onChange={e => setUserProfile(prev => ({...prev, currentWeight: e.target.value}))}
                        style={styles.input}
                        placeholder="145"
                      />
                    </div>
                    <div>
                      <label style={styles.label}>UNIT</label>
                      <select
                        value={userProfile.weightUnit}
                        onChange={e => setUserProfile(prev => ({...prev, weightUnit: e.target.value}))}
                        style={styles.input}
                      >
                        <option value="lbs">lbs</option>
                        <option value="kg">kg</option>
                      </select>
                    </div>
                  </div>

                  <div style={{marginBottom: '24px'}}>
                    <label style={styles.label}>AVATAR</label>
                    <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
                      {['💪', '🏋️', '🧘', '🏃', '🚴', '🏊', '⭐', '🔥'].map(emoji => (
                        <button
                          key={emoji}
                          onClick={() => setUserProfile(prev => ({...prev, avatar: emoji}))}
                          style={{
                            width: '44px',
                            height: '44px',
                            border: userProfile.avatar === emoji ? '2px solid #E8636E' : '2px solid rgba(255,255,255,0.1)',
                            background: userProfile.avatar === emoji ? 'rgba(232, 99, 110, 0.2)' : 'rgba(255,255,255,0.04)',
                            borderRadius: '12px',
                            fontSize: '20px',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Cycle Tracking Settings - Moved to dedicated section */}
                  <div style={{
                    padding: '24px',
                    background: 'rgba(232, 180, 184, 0.08)',
                    border: '1px solid rgba(232, 180, 184, 0.2)',
                    borderRadius: '16px',
                    marginBottom: '24px'
                  }}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px'}}>
                      <span style={{fontSize: '28px'}}>🌙</span>
                      <div>
                        <h4 style={{margin: 0, fontSize: '16px', fontWeight: '600'}}>Cycle Tracking</h4>
                        <span style={{fontSize: '13px', color: 'rgba(255,255,255,0.5)'}}>Optimize workouts based on your menstrual cycle</span>
                      </div>
                    </div>
                    
                    {/* Tracking Status Options */}
                    <div style={{marginBottom: '20px'}}>
                      <label style={{display: 'block', fontSize: '12px', fontWeight: '600', color: 'rgba(255,255,255,0.7)', marginBottom: '10px'}}>
                        Tracking Status
                      </label>
                      <div style={{display: 'flex', gap: '10px', flexWrap: 'wrap'}}>
                        {[
                          { value: 'not_tracking', label: 'Not Tracking', icon: '○' },
                          { value: 'tracking', label: 'Tracking', icon: '🌙' },
                          { value: 'not_applicable', label: 'Not Applicable', icon: '—' }
                        ].map(option => (
                          <button
                            key={option.value}
                            onClick={() => updateCycleTracking({ status: option.value })}
                            style={{
                              flex: '1',
                              minWidth: '120px',
                              padding: '14px 16px',
                              background: userProfile.cycleTracking?.status === option.value 
                                ? 'linear-gradient(135deg, #E8636E 0%, #D94F5C 100%)' 
                                : 'rgba(255,255,255,0.06)',
                              border: 'none',
                              borderRadius: '12px',
                              color: userProfile.cycleTracking?.status === option.value ? '#fff' : 'rgba(255,255,255,0.6)',
                              fontSize: '13px',
                              fontWeight: '600',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '8px'
                            }}
                          >
                            <span>{option.icon}</span>
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    {/* Cycle Settings - only show when tracking */}
                    {userProfile.cycleTracking?.status === 'tracking' && (
                      <div style={{
                        padding: '20px',
                        background: 'rgba(255,255,255,0.04)',
                        borderRadius: '12px'
                      }}>
                        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px'}}>
                          <div>
                            <label style={{display: 'block', fontSize: '12px', fontWeight: '600', color: 'rgba(255,255,255,0.7)', marginBottom: '8px'}}>
                              Cycle Length (days)
                            </label>
                            <input
                              type="number"
                              min="21"
                              max="40"
                              value={userProfile.cycleTracking?.cycleLength || 28}
                              onChange={e => updateCycleTracking({ cycleLength: parseInt(e.target.value) || 28 })}
                              style={{
                                width: '100%',
                                padding: '14px 16px',
                                background: 'rgba(255,255,255,0.06)',
                                border: '2px solid rgba(255,255,255,0.1)',
                                borderRadius: '12px',
                                color: '#fff',
                                fontSize: '15px'
                              }}
                            />
                          </div>
                          <div>
                            <label style={{display: 'block', fontSize: '12px', fontWeight: '600', color: 'rgba(255,255,255,0.7)', marginBottom: '8px'}}>
                              Last Period Start
                            </label>
                            <input
                              type="date"
                              value={userProfile.cycleTracking?.lastPeriodDate || ''}
                              onChange={e => updateCycleTracking({ lastPeriodDate: e.target.value })}
                              style={{
                                width: '100%',
                                padding: '14px 16px',
                                background: 'rgba(255,255,255,0.06)',
                                border: '2px solid rgba(255,255,255,0.1)',
                                borderRadius: '12px',
                                color: '#fff',
                                fontSize: '15px'
                              }}
                            />
                          </div>
                        </div>
                        
                        {/* Current Phase Display */}
                        {currentPhase && (
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '16px',
                            background: `${CYCLE_PHASES[currentPhase].color}15`,
                            borderRadius: '12px',
                            marginTop: '12px'
                          }}>
                            <span style={{fontSize: '32px'}}>{CYCLE_PHASES[currentPhase].icon}</span>
                            <div>
                              <span style={{color: CYCLE_PHASES[currentPhase].color, fontWeight: '600', fontSize: '14px'}}>
                                Day {currentCycleDay} — {CYCLE_PHASES[currentPhase].name}
                              </span>
                              <span style={{display: 'block', fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '2px'}}>
                                {CYCLE_PHASES[currentPhase].description}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {userProfile.cycleTracking?.status === 'not_applicable' && (
                      <p style={{fontSize: '13px', color: 'rgba(255,255,255,0.5)', margin: 0, fontStyle: 'italic'}}>
                        Cycle-synced features are disabled. Workout plans will use standard periodization.
                      </p>
                    )}
                    
                    {userProfile.cycleTracking?.status === 'not_tracking' && (
                      <p style={{fontSize: '13px', color: 'rgba(255,255,255,0.5)', margin: 0, fontStyle: 'italic'}}>
                        Enable tracking to optimize your workouts based on your cycle phase.
                      </p>
                    )}
                  </div>

                  <button 
                    onClick={handleLogout} 
                    style={{
                      width: '100%',
                      padding: '16px',
                      background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
                      border: 'none',
                      borderRadius: '14px',
                      color: '#F0E8E4',
                      fontSize: '14px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      marginTop: '16px',
                      boxShadow: '0 4px 15px rgba(85, 70, 64, 0.3)'
                    }}
                  >
                    Logout
                  </button>
                  
                  <button 
                    onClick={() => {
                      if (window.confirm('Are you sure you want to delete your account? This action cannot be undone. All your data including workouts, plans, and profile information will be permanently deleted.')) {
                        // Delete user from storage
                        const users = getUsersFromStorage();
                        const updatedUsers = users.filter(u => u.id !== userProfile.id);
                        saveUsersToStorage(updatedUsers);
                        deleteUserDataFromStorage(userProfile.id);
                        setCurrentUserInStorage(null);
                        // Reset state
                        setIsLoggedIn(false);
                        setShowLogin(true);
                        setLoginForm({ email: '', password: '' });
                        setUserProfile(getDefaultProfile());
                        setWorkouts([]);
                        setWorkoutPlans([]);
                        setActivePlan(null);
                        setActiveMealPlan(null);
                        setShowProfile(false);
                      }
                    }} 
                    style={{
                      width: '100%',
                      padding: '14px',
                      background: 'transparent',
                      border: '2px solid rgba(201, 124, 93, 0.4)',
                      borderRadius: '14px',
                      color: '#C97C5D',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      marginTop: '12px'
                    }}
                  >
                    Delete Account
                  </button>
                </div>
              )}

              {/* Measurements Tab */}
              {profileTab === 'measurements' && (
                <div style={{animation: 'slideIn 0.3s ease'}}>
                  {/* Current Weight */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '20px',
                    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
                    borderRadius: '18px',
                    marginBottom: '16px',
                    boxShadow: '0 6px 20px rgba(85, 70, 64, 0.25)'
                  }}>
                    <div>
                      <span style={{fontSize: '11px', color: 'rgba(240,232,228,0.5)', display: 'block', textTransform: 'uppercase', letterSpacing: '1px'}}>CURRENT WEIGHT</span>
                      <span style={{fontSize: '32px', fontWeight: '800', color: '#2E86AB'}}>
                        {userProfile.currentWeight || '—'} {userProfile.weightUnit}
                      </span>
                      {userProfile.goalWeight && (
                        <span style={{fontSize: '12px', color: 'rgba(240,232,228,0.5)', display: 'block'}}>
                          Goal: {userProfile.goalWeight} {userProfile.weightUnit}
                          {userProfile.currentWeight && userProfile.goalWeight && (
                            <span style={{color: parseFloat(userProfile.currentWeight) > parseFloat(userProfile.goalWeight) ? '#C97C5D' : '#2E86AB', marginLeft: '8px', fontWeight: '600'}}>
                              ({parseFloat(userProfile.currentWeight) - parseFloat(userProfile.goalWeight) > 0 ? '+' : ''}{(parseFloat(userProfile.currentWeight) - parseFloat(userProfile.goalWeight)).toFixed(1)} to go)
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setShowWeightLog(true)}
                      style={{
                        padding: '12px 20px',
                        background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
                        border: 'none',
                        color: '#F0E8E4',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        borderRadius: '12px',
                        boxShadow: '0 4px 15px rgba(46, 134, 171, 0.3)'
                      }}
                    >
                      + LOG WEIGHT
                    </button>
                  </div>

                  {/* Weight History Chart Placeholder */}
                  {userProfile.weightHistory.length > 0 && (
                    <div style={{
                      padding: '16px',
                      background: '#111',
                      border: '1px solid #222',
                      borderRadius: '8px',
                      marginBottom: '16px'
                    }}>
                      <h4 style={{margin: '0 0 12px', fontSize: '11px', letterSpacing: '2px', color: '#666'}}>WEIGHT HISTORY</h4>
                      <div style={{display: 'flex', flexDirection: 'column', gap: '4px'}}>
                        {userProfile.weightHistory.slice(-5).reverse().map((entry, i) => (
                          <div key={i} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            background: i === 0 ? 'rgba(77, 255, 184, 0.1)' : '#0a0a0a',
                            borderRadius: '4px',
                            fontSize: '12px'
                          }}>
                            <span style={{color: '#888'}}>{new Date(entry.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                            <span style={{color: '#fff', fontWeight: 'bold'}}>{entry.weight} {userProfile.weightUnit}</span>
                            {entry.notes && <span style={{color: '#666', fontSize: '10px'}}>{entry.notes}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Body Measurements */}
                  <div style={{
                    padding: '20px',
                    background: '#111',
                    border: '1px solid #222',
                    borderRadius: '8px',
                    marginBottom: '16px'
                  }}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px'}}>
                      <h4 style={{margin: 0, fontSize: '14px'}}>📏 Body Measurements</h4>
                      <button
                        onClick={() => setShowMeasurementLog(true)}
                        style={{
                          padding: '8px 16px',
                          background: 'transparent',
                          border: '1px solid #4DFFB8',
                          color: '#4DFFB8',
                          fontSize: '11px',
                          cursor: 'pointer',
                          fontFamily: '"Space Mono", monospace',
                          borderRadius: '6px'
                        }}
                      >
                        + UPDATE
                      </button>
                    </div>
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px'}}>
                      {[
                        { key: 'chest', label: 'Chest' },
                        { key: 'waist', label: 'Waist' },
                        { key: 'hips', label: 'Hips' },
                        { key: 'thighs', label: 'Thighs' },
                        { key: 'arms', label: 'Arms' },
                        { key: 'neck', label: 'Neck' }
                      ].map(m => (
                        <div key={m.key} style={{
                          padding: '12px',
                          background: '#0a0a0a',
                          borderRadius: '6px',
                          textAlign: 'center'
                        }}>
                          <span style={{fontSize: '10px', color: '#666', display: 'block'}}>{m.label.toUpperCase()}</span>
                          <span style={{fontSize: '20px', fontWeight: 'bold', color: userProfile.measurements[m.key] ? '#fff' : '#333'}}>
                            {userProfile.measurements[m.key] || '—'}
                          </span>
                          <span style={{fontSize: '10px', color: '#666'}}> {userProfile.measurements.unit}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Goal Weight */}
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                    <div>
                      <label style={styles.label}>GOAL WEIGHT</label>
                      <input
                        type="number"
                        value={userProfile.goalWeight}
                        onChange={e => setUserProfile(prev => ({...prev, goalWeight: e.target.value}))}
                        style={styles.input}
                        placeholder="135"
                      />
                    </div>
                    <div>
                      <label style={styles.label}>WEIGHT UNIT</label>
                      <select
                        value={userProfile.weightUnit}
                        onChange={e => setUserProfile(prev => ({...prev, weightUnit: e.target.value}))}
                        style={styles.input}
                      >
                        <option value="lbs">Pounds (lbs)</option>
                        <option value="kg">Kilograms (kg)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Goals Tab */}
              {profileTab === 'goals' && (
                <div style={{animation: 'slideIn 0.3s ease'}}>
                  <div style={{marginBottom: '24px'}}>
                    <label style={styles.label}>PRIMARY GOAL</label>
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px'}}>
                      {FITNESS_GOALS.map(goal => (
                        <button
                          key={goal.value}
                          onClick={() => setUserProfile(prev => ({...prev, primaryGoal: goal.value}))}
                          style={{
                            padding: '16px',
                            background: userProfile.primaryGoal === goal.value ? 'rgba(77, 255, 184, 0.15)' : '#111',
                            border: `2px solid ${userProfile.primaryGoal === goal.value ? '#4DFFB8' : '#333'}`,
                            borderRadius: '8px',
                            cursor: 'pointer',
                            textAlign: 'center',
                            fontFamily: '"Space Mono", monospace'
                          }}
                        >
                          <span style={{fontSize: '24px', display: 'block', marginBottom: '8px'}}>{goal.icon}</span>
                          <span style={{fontSize: '12px', fontWeight: 'bold', color: '#fff'}}>{goal.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px'}}>
                    <div>
                      <label style={styles.label}>TARGET DATE</label>
                      <input
                        type="date"
                        value={userProfile.targetDate}
                        onChange={e => setUserProfile(prev => ({...prev, targetDate: e.target.value}))}
                        style={styles.input}
                      />
                    </div>
                    <div>
                      <label style={styles.label}>WORKOUTS PER WEEK</label>
                      <div style={{display: 'flex', gap: '8px'}}>
                        {[3, 4, 5, 6].map(num => (
                          <button
                            key={num}
                            onClick={() => setUserProfile(prev => ({...prev, weeklyWorkoutTarget: num}))}
                            style={{
                              flex: 1,
                              padding: '12px',
                              background: userProfile.weeklyWorkoutTarget === num ? '#E8636E' : 'rgba(255,255,255,0.06)',
                              border: 'none',
                              borderRadius: '10px',
                              color: userProfile.weeklyWorkoutTarget === num ? '#fff' : 'rgba(255,255,255,0.6)',
                              fontSize: '16px',
                              fontWeight: '600',
                              cursor: 'pointer'
                            }}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Activity Level */}
                  <div style={{marginBottom: '24px'}}>
                    <label style={styles.label}>ACTIVITY LEVEL (for macro calculations)</label>
                    <div style={{display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px'}}>
                      {Object.entries(ACTIVITY_LABELS).map(([key, label]) => (
                        <button
                          key={key}
                          onClick={() => setUserProfile(prev => ({...prev, activityLevel: key}))}
                          style={{
                            padding: '12px 8px',
                            background: userProfile.activityLevel === key ? '#E8636E' : 'rgba(255,255,255,0.06)',
                            border: 'none',
                            borderRadius: '10px',
                            color: userProfile.activityLevel === key ? '#fff' : 'rgba(255,255,255,0.6)',
                            fontSize: '11px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            textAlign: 'center'
                          }}
                        >
                          {key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                    <p style={{fontSize: '12px', color: 'rgba(255,255,255,0.4)', marginTop: '8px'}}>
                      {ACTIVITY_LABELS[userProfile.activityLevel] || 'Select your typical activity level'}
                    </p>
                  </div>

                  {userProfile.targetDate && (
                    <div style={{
                      padding: '16px',
                      background: 'rgba(77, 255, 184, 0.1)',
                      border: '1px solid #4DFFB8',
                      borderRadius: '8px',
                      textAlign: 'center'
                    }}>
                      <span style={{fontSize: '32px', fontWeight: 'bold', color: '#4DFFB8'}}>
                        {Math.max(0, Math.ceil((new Date(userProfile.targetDate) - new Date()) / 86400000))}
                      </span>
                      <span style={{display: 'block', fontSize: '11px', color: '#888'}}>DAYS TO GOAL</span>
                    </div>
                  )}
                </div>
              )}

              {/* Notes Tab */}
              {profileTab === 'notes' && (
                <div style={{animation: 'slideIn 0.3s ease'}}>
                  <div style={{marginBottom: '24px'}}>
                    <label style={styles.label}>⚠️ INJURIES / LIMITATIONS</label>
                    <textarea
                      value={userProfile.injuries}
                      onChange={e => setUserProfile(prev => ({...prev, injuries: e.target.value}))}
                      style={{...styles.textarea, minHeight: '100px', borderColor: '#FF6B9D40'}}
                      placeholder="Note any injuries, limitations, or things to avoid..."
                    />
                  </div>

                  <div>
                    <label style={styles.label}>📝 GENERAL NOTES</label>
                    <textarea
                      value={userProfile.notes}
                      onChange={e => setUserProfile(prev => ({...prev, notes: e.target.value}))}
                      style={{...styles.textarea, minHeight: '150px'}}
                      placeholder="Training preferences, focus areas, reminders..."
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Weight Log Modal */}
      {showWeightLog && (
        <div style={styles.modalOverlay} onClick={() => setShowWeightLog(false)}>
          <div style={{...styles.modal, maxWidth: '400px'}} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>LOG WEIGHT</h2>
              <button onClick={() => setShowWeightLog(false)} style={styles.closeBtn}>×</button>
            </div>
            <div style={{padding: '24px'}}>
              <div style={{marginBottom: '16px'}}>
                <label style={styles.label}>WEIGHT ({userProfile.weightUnit})</label>
                <input
                  type="number"
                  step="0.1"
                  value={newWeight.weight}
                  onChange={e => setNewWeight(prev => ({...prev, weight: e.target.value}))}
                  style={{...styles.input, fontSize: '24px', textAlign: 'center'}}
                  placeholder="145"
                  autoFocus
                />
              </div>
              <div style={{marginBottom: '16px'}}>
                <label style={styles.label}>DATE</label>
                <input
                  type="date"
                  value={newWeight.date}
                  onChange={e => setNewWeight(prev => ({...prev, date: e.target.value}))}
                  style={styles.input}
                />
              </div>
              <div style={{marginBottom: '24px'}}>
                <label style={styles.label}>NOTES (optional)</label>
                <input
                  type="text"
                  value={newWeight.notes}
                  onChange={e => setNewWeight(prev => ({...prev, notes: e.target.value}))}
                  style={styles.input}
                  placeholder="Morning weigh-in, after workout, etc."
                />
              </div>
              <button onClick={logWeight} style={styles.saveBtn}>
                SAVE WEIGHT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Measurement Log Modal */}
      {showMeasurementLog && (
        <div style={styles.modalOverlay} onClick={() => setShowMeasurementLog(false)}>
          <div style={{...styles.modal, maxWidth: '500px'}} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>LOG MEASUREMENTS</h2>
              <button onClick={() => setShowMeasurementLog(false)} style={styles.closeBtn}>×</button>
            </div>
            <div style={{padding: '24px'}}>
              <div style={{marginBottom: '16px'}}>
                <label style={styles.label}>DATE</label>
                <input
                  type="date"
                  value={newMeasurements.date}
                  onChange={e => setNewMeasurements(prev => ({...prev, date: e.target.value}))}
                  style={styles.input}
                />
              </div>
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '16px'}}>
                {[
                  { key: 'chest', label: 'Chest' },
                  { key: 'waist', label: 'Waist' },
                  { key: 'hips', label: 'Hips' },
                  { key: 'thighs', label: 'Thighs' },
                  { key: 'arms', label: 'Arms' },
                  { key: 'neck', label: 'Neck' }
                ].map(m => (
                  <div key={m.key}>
                    <label style={{...styles.label, fontSize: '9px'}}>{m.label.toUpperCase()} ({userProfile.measurements.unit})</label>
                    <input
                      type="number"
                      step="0.1"
                      value={newMeasurements[m.key]}
                      onChange={e => setNewMeasurements(prev => ({...prev, [m.key]: e.target.value}))}
                      style={styles.input}
                      placeholder={userProfile.measurements[m.key] || '—'}
                    />
                  </div>
                ))}
              </div>
              <div style={{marginBottom: '24px'}}>
                <label style={styles.label}>NOTES (optional)</label>
                <input
                  type="text"
                  value={newMeasurements.notes}
                  onChange={e => setNewMeasurements(prev => ({...prev, notes: e.target.value}))}
                  style={styles.input}
                  placeholder="Morning measurement, post-workout, etc."
                />
              </div>
              <button onClick={logMeasurements} style={styles.saveBtn}>
                SAVE MEASUREMENTS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer style={{
        padding: '28px',
        textAlign: 'center',
        borderTop: 'none',
        marginTop: '40px',
        background: 'linear-gradient(135deg, #554640 0%, #3d332e 100%)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'linear-gradient(90deg, transparent, #C97C5D, #2E86AB, transparent)'}}></div>
        <span style={{fontSize: '14px', color: 'rgba(240,232,228,0.5)', fontWeight: '600'}}>MUSCLE<span style={{color: '#C97C5D'}}>GANG</span> v3.0</span>
        <span style={{margin: '0 16px', color: 'rgba(240,232,228,0.2)'}}>•</span>
        <span style={{fontSize: '13px', color: 'rgba(240,232,228,0.5)'}}>Track • Plan • Conquer</span>
        {cycleTrackingEnabled && (
          <>
            <span style={{margin: '0 16px', color: 'rgba(240,232,228,0.2)'}}>•</span>
            <span style={{fontSize: '13px', color: '#C97C5D', fontWeight: '600'}}>🌙 Cycle-Synced</span>
          </>
        )}
      </footer>
        </>
      )}
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    background: '#F0E8E4',
    color: '#554640',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    position: 'relative',
    overflow: 'hidden'
  },
  authContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    background: '#F0E8E4'
  },
  authCard: {
    background: '#ffffff',
    borderRadius: '32px',
    padding: '48px 40px',
    width: '100%',
    maxWidth: '400px',
    boxShadow: '0 8px 40px rgba(0,0,0,0.08)',
    color: '#1A1A2E'
  },
  scanline: {
    display: 'none'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '24px 32px',
    borderBottom: '1px solid #E8E8E8',
    background: '#fff'
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  logoIcon: {
    fontSize: '32px',
    color: '#E85A5A'
  },
  logoText: {
    fontWeight: '700',
    fontSize: '24px',
    letterSpacing: '-0.5px',
    color: '#1A1A2E'
  },
  logoAccent: {
    color: '#E85A5A'
  },
  logoGang: {
    color: '#FF4D4D'
  },
  headerStats: {
    display: 'flex',
    gap: '32px'
  },
  headerStat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end'
  },
  headerStatValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#4DFFB8'
  },
  headerStatLabel: {
    fontSize: '10px',
    color: '#666',
    letterSpacing: '2px'
  },
  nav: {
    display: 'flex',
    gap: '4px',
    padding: '16px 32px',
    borderBottom: '1px solid #222',
    background: '#0d0d0d'
  },
  navBtn: {
    background: 'transparent',
    border: 'none',
    color: '#666',
    padding: '12px 24px',
    fontSize: '12px',
    letterSpacing: '3px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    fontFamily: '"Space Mono", monospace'
  },
  navBtnActive: {
    color: '#4DFFB8',
    borderBottom: '2px solid #4DFFB8'
  },
  // Cycle Tracking Styles
  cycleIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 14px',
    border: '1px solid',
    borderRadius: '8px'
  },
  cycleCard: {
    background: '#111',
    border: '1px solid #222',
    padding: '20px',
    borderRadius: '12px',
    transition: 'all 0.2s ease'
  },
  cycleToggleBtn: {
    padding: '10px 20px',
    border: 'none',
    fontSize: '12px',
    fontWeight: 'bold',
    letterSpacing: '1px',
    cursor: 'pointer',
    fontFamily: '"Space Mono", monospace',
    borderRadius: '6px'
  },
  multiplierBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    background: '#0a0a0a',
    padding: '12px 16px',
    borderRadius: '8px'
  },
  main: {
    padding: '32px',
    maxWidth: '1200px',
    margin: '0 auto'
  },
  dashboard: {
    animation: 'slideIn 0.4s ease'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '16px',
    marginBottom: '32px'
  },
  statCard: {
    background: '#111',
    border: '1px solid #222',
    padding: '24px',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    transition: 'all 0.2s ease'
  },
  statIcon: {
    fontSize: '32px',
    color: '#4DFFB8',
    opacity: 0.8
  },
  statContent: {
    display: 'flex',
    flexDirection: 'column'
  },
  statValue: {
    fontSize: '28px',
    fontWeight: 'bold',
    color: '#fff'
  },
  statLabel: {
    fontSize: '10px',
    color: '#666',
    letterSpacing: '2px'
  },
  newWorkoutBtn: {
    width: '100%',
    padding: '20px',
    background: '#4DFFB8',
    border: 'none',
    color: '#000',
    fontSize: '14px',
    fontWeight: 'bold',
    letterSpacing: '3px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    marginBottom: '32px',
    transition: 'all 0.2s ease',
    fontFamily: '"Space Mono", monospace'
  },
  newWorkoutIcon: {
    fontSize: '24px',
    fontWeight: 'bold'
  },
  recentSection: {
    marginTop: '16px'
  },
  sectionTitle: {
    fontSize: '13px',
    letterSpacing: '3px',
    color: '#554640',
    marginBottom: '20px',
    paddingBottom: '12px',
    borderBottom: '2px solid rgba(201, 124, 93, 0.3)',
    fontWeight: '700',
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  workoutList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  workoutCard: {
    background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
    borderRadius: '18px',
    borderLeft: '4px solid',
    padding: '18px 22px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    animation: 'slideIn 0.4s ease backwards',
    boxShadow: '0 6px 20px rgba(85, 70, 64, 0.2)'
  },
  workoutCardLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  },
  workoutIcon: {
    fontSize: '24px'
  },
  workoutInfo: {
    display: 'flex',
    flexDirection: 'column'
  },
  workoutType: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: '#fff'
  },
  cardioSubtype: {
    fontWeight: 'normal',
    color: '#FF4D4D',
    fontSize: '12px'
  },
  cardioSubtypeDetail: {
    fontWeight: 'normal',
    color: '#FF4D4D',
    fontSize: '14px'
  },
  workoutDate: {
    fontSize: '12px',
    color: '#666'
  },
  workoutCardRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  },
  workoutDuration: {
    fontSize: '14px',
    color: '#4DFFB8'
  },
  workoutMood: {
    fontSize: '20px'
  },
  intensityBar: {
    display: 'flex',
    gap: '2px'
  },
  intensitySegment: {
    width: '8px',
    height: '16px'
  },
  // Progress View Styles
  progressView: {
    animation: 'slideIn 0.4s ease'
  },
  progressControls: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: '24px',
    marginBottom: '32px'
  },
  exerciseSelector: {
    display: 'flex',
    flexDirection: 'column'
  },
  select: {
    background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
    border: 'none',
    color: '#F0E8E4',
    padding: '16px 18px',
    fontSize: '14px',
    borderRadius: '14px',
    cursor: 'pointer',
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='%23C97C5D' viewBox='0 0 16 16'%3E%3Cpath d='M8 11L3 6h10l-5 5z'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 16px center',
    boxShadow: '0 4px 15px rgba(85, 70, 64, 0.3)'
  },
  cardioTypeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '10px'
  },
  cardioTypeBtn: {
    background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
    border: 'none',
    borderRadius: '14px',
    padding: '14px 10px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
    boxShadow: '0 4px 15px rgba(85, 70, 64, 0.2)'
  },
  cardioTypeIcon: {
    fontSize: '22px'
  },
  cardioTypeLabel: {
    fontSize: '10px',
    letterSpacing: '0.5px',
    color: 'rgba(240,232,228,0.6)',
    textAlign: 'center'
  },
  timeRangeSelector: {
    display: 'flex',
    flexDirection: 'column'
  },
  timeRangeBtns: {
    display: 'flex',
    gap: '8px'
  },
  timeRangeBtn: {
    flex: 1,
    padding: '14px 10px',
    border: 'none',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '700',
    letterSpacing: '1px',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  progressStatsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '14px',
    marginBottom: '32px'
  },
  progressStatCard: {
    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
    borderRadius: '20px',
    borderLeft: '4px solid #C97C5D',
    padding: '22px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
  },
  progressStatLabel: {
    fontSize: '10px',
    letterSpacing: '2px',
    color: 'rgba(240,232,228,0.5)',
    textTransform: 'uppercase'
  },
  progressStatValue: {
    fontSize: '26px',
    fontWeight: '800',
    color: '#F0E8E4'
  },
  progressStatPercent: {
    fontSize: '13px',
    fontWeight: '600'
  },
  // Plan View Styles
  planView: {
    animation: 'slideIn 0.4s ease'
  },
  planHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px'
  },
  generatePlanBtn: {
    background: 'linear-gradient(135deg, #2E86AB 0%, #1a5a75 100%)',
    border: 'none',
    color: '#F0E8E4',
    padding: '14px 28px',
    fontSize: '13px',
    fontWeight: '700',
    borderRadius: '14px',
    cursor: 'pointer',
    boxShadow: '0 8px 24px rgba(46, 134, 171, 0.35)'
  },
  planOverview: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
    borderRadius: '24px',
    padding: '28px',
    marginBottom: '24px',
    boxShadow: '0 10px 40px rgba(85, 70, 64, 0.3)'
  },
  planOverviewLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  planGoalBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px'
  },
  planGoalIcon: {
    fontSize: '36px'
  },
  planGoalText: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#F0E8E4'
  },
  planMeta: {
    fontSize: '13px',
    color: 'rgba(240,232,228,0.6)',
    textTransform: 'capitalize'
  },
  planMetaDivider: {
    margin: '0 10px'
  },
  planOverviewRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '32px'
  },
  planDaysRemaining: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    background: 'rgba(0,0,0,0.2)',
    borderRadius: '16px',
    padding: '16px 24px'
  },
  planDaysNumber: {
    fontSize: '40px',
    fontWeight: '800',
    color: '#2E86AB'
  },
  planDaysLabel: {
    fontSize: '10px',
    letterSpacing: '2px',
    color: 'rgba(240,232,228,0.5)',
    textTransform: 'uppercase'
  },
  planProgress: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    minWidth: '220px'
  },
  planProgressBar: {
    height: '10px',
    background: 'rgba(0,0,0,0.3)',
    borderRadius: '6px',
    overflow: 'hidden'
  },
  planProgressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #C97C5D, #2E86AB)',
    borderRadius: '6px',
    transition: 'width 0.3s ease'
  },
  planProgressText: {
    fontSize: '12px',
    color: 'rgba(240,232,228,0.6)'
  },
  weekSelector: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '24px',
    padding: '18px',
    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
    borderRadius: '20px',
    boxShadow: '0 8px 30px rgba(85, 70, 64, 0.25)'
  },
  weekNavBtn: {
    background: 'rgba(201, 124, 93, 0.2)',
    border: 'none',
    color: '#C97C5D',
    width: '40px',
    height: '40px',
    borderRadius: '12px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '700'
  },
  weekIndicators: {
    display: 'flex',
    gap: '8px',
    flex: 1,
    justifyContent: 'center'
  },
  weekDot: {
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  weekDisplay: {
    background: 'linear-gradient(145deg, #554640 0%, #3d332e 100%)',
    borderRadius: '24px',
    padding: '28px',
    boxShadow: '0 10px 40px rgba(85, 70, 64, 0.3)'
  },
  weekHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px'
  },
  weekTitle: {
    fontSize: '20px',
    fontWeight: '800',
    margin: 0,
    color: '#F0E8E4'
  },
  phaseBadge: {
    padding: '8px 16px',
    fontSize: '11px',
    letterSpacing: '1px',
    color: '#1a1a1a',
    fontWeight: '800',
    borderRadius: '20px'
  },
  weekDays: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: '12px'
  },
  planDayCard: {
    background: '#0a0a0a',
    border: '1px solid #222',
    borderLeft: '3px solid',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    minHeight: '180px'
  },
  planDayHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  planDayName: {
    fontSize: '12px',
    fontWeight: 'bold',
    color: '#fff'
  },
  planDayDate: {
    fontSize: '10px',
    color: '#666'
  },
  planDayContent: {
    flex: 1
  },
  planDayType: {
    fontSize: '13px',
    color: '#4DFFB8',
    display: 'block',
    marginBottom: '4px'
  },
  planDayDuration: {
    fontSize: '11px',
    color: '#666'
  },
  planExerciseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    marginTop: '8px'
  },
  planExerciseItem: {
    fontSize: '9px',
    color: '#666',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  planExerciseMore: {
    fontSize: '9px',
    color: '#4DFFB8'
  },
  completeBtn: {
    marginTop: 'auto',
    padding: '8px',
    border: '1px solid #4DFFB8',
    fontSize: '9px',
    letterSpacing: '1px',
    cursor: 'pointer',
    fontFamily: '"Space Mono", monospace',
    transition: 'all 0.2s ease'
  },
  planEndingBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    background: 'rgba(255, 77, 77, 0.1)',
    border: '1px solid #FF4D4D',
    padding: '20px',
    marginTop: '24px'
  },
  planEndingIcon: {
    fontSize: '32px'
  },
  planEndingText: {
    flex: 1
  },
  planEndingBtn: {
    background: '#FF4D4D',
    border: 'none',
    color: '#fff',
    padding: '12px 20px',
    fontSize: '11px',
    letterSpacing: '1px',
    cursor: 'pointer',
    fontFamily: '"Space Mono", monospace'
  },
  noPlanMessage: {
    textAlign: 'center',
    padding: '80px 40px',
    background: '#111',
    border: '1px solid #222'
  },
  noPlanIcon: {
    fontSize: '64px',
    display: 'block',
    marginBottom: '24px'
  },
  noPlanTitle: {
    fontSize: '24px',
    marginBottom: '12px'
  },
  noPlanText: {
    color: '#666',
    marginBottom: '32px',
    maxWidth: '400px',
    margin: '0 auto 32px'
  },
  generatePlanBtnLarge: {
    background: '#4DFFB8',
    border: 'none',
    color: '#000',
    padding: '16px 32px',
    fontSize: '14px',
    fontWeight: 'bold',
    letterSpacing: '3px',
    cursor: 'pointer',
    fontFamily: '"Space Mono", monospace'
  },
  // Plan Generator Modal Styles
  previousPlanSummary: {
    background: 'rgba(77, 255, 184, 0.1)',
    border: '1px solid #4DFFB8',
    padding: '20px',
    marginBottom: '24px'
  },
  previousPlanTitle: {
    fontSize: '14px',
    marginBottom: '16px',
    margin: 0,
    marginBottom: '16px'
  },
  previousPlanStats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '16px',
    marginBottom: '12px'
  },
  previousPlanStat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center'
  },
  previousPlanStatValue: {
    fontSize: '20px',
    fontWeight: 'bold',
    color: '#4DFFB8'
  },
  previousPlanStatLabel: {
    fontSize: '10px',
    color: '#666'
  },
  previousPlanNote: {
    fontSize: '12px',
    color: '#999',
    margin: 0
  },
  goalGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px'
  },
  goalBtn: {
    background: 'transparent',
    border: '2px solid #333',
    padding: '16px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
    fontFamily: '"Space Mono", monospace'
  },
  goalIcon: {
    fontSize: '28px'
  },
  goalLabel: {
    fontSize: '12px',
    fontWeight: 'bold',
    color: '#fff'
  },
  goalDesc: {
    fontSize: '9px',
    color: '#666',
    textAlign: 'center'
  },
  experienceGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px'
  },
  experienceBtn: {
    background: 'transparent',
    border: '2px solid #333',
    padding: '16px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    transition: 'all 0.2s ease',
    fontFamily: '"Space Mono", monospace'
  },
  experienceLabel: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: '#fff'
  },
  experienceDesc: {
    fontSize: '10px',
    color: '#666'
  },
  daysGrid: {
    display: 'flex',
    gap: '12px'
  },
  daysBtn: {
    flex: 1,
    padding: '16px',
    border: '2px solid #333',
    fontSize: '20px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    fontFamily: '"Space Mono", monospace'
  },
  planPreview: {
    background: '#0a0a0a',
    border: '1px solid #222',
    padding: '16px',
    marginTop: '24px'
  },
  planPreviewTitle: {
    fontSize: '10px',
    letterSpacing: '2px',
    color: '#666',
    marginBottom: '12px',
    margin: 0,
    marginBottom: '12px'
  },
  planPreviewContent: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '8px'
  },
  planPreviewPhase: {
    padding: '12px',
    background: '#111',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px'
  },
  phaseLabel: {
    fontSize: '9px',
    color: '#666'
  },
  phaseName: {
    fontSize: '12px',
    fontWeight: 'bold',
    color: '#4DFFB8'
  },
  generateBtn: {
    width: '100%',
    padding: '18px',
    background: '#4DFFB8',
    border: 'none',
    color: '#000',
    fontSize: '14px',
    fontWeight: 'bold',
    letterSpacing: '3px',
    cursor: 'pointer',
    marginTop: '24px',
    fontFamily: '"Space Mono", monospace'
  },
  chartContainer: {
    background: '#111',
    border: '1px solid #222',
    padding: '24px',
    marginBottom: '24px'
  },
  chartTitle: {
    fontSize: '11px',
    letterSpacing: '3px',
    color: '#666',
    marginBottom: '16px',
    margin: 0,
    marginBottom: '16px'
  },
  chartWrapper: {
    marginLeft: '-10px'
  },
  sessionHistory: {
    background: '#111',
    border: '1px solid #222',
    padding: '24px'
  },
  sessionTable: {
    display: 'flex',
    flexDirection: 'column'
  },
  sessionTableHeader: {
    display: 'grid',
    gridTemplateColumns: '1.5fr 1fr 0.7fr 0.7fr 1fr',
    gap: '16px',
    padding: '12px 16px',
    background: '#0a0a0a',
    fontSize: '10px',
    letterSpacing: '2px',
    color: '#666',
    borderBottom: '1px solid #222'
  },
  sessionTableRow: {
    display: 'grid',
    gridTemplateColumns: '1.5fr 1fr 0.7fr 0.7fr 1fr',
    gap: '16px',
    padding: '14px 16px',
    fontSize: '13px',
    borderBottom: '1px solid #1a1a1a',
    transition: 'background 0.2s ease'
  },
  sessionWeight: {
    color: '#4DFFB8',
    fontWeight: 'bold'
  },
  sessionVolume: {
    color: '#FF4DDB'
  },
  noDataMessage: {
    textAlign: 'center',
    padding: '80px 40px',
    background: '#111',
    border: '1px solid #222'
  },
  noDataIcon: {
    fontSize: '48px',
    color: '#333',
    display: 'block',
    marginBottom: '24px'
  },
  noDataHint: {
    fontSize: '12px',
    color: '#666',
    marginTop: '8px'
  },
  historyView: {
    animation: 'slideIn 0.4s ease'
  },
  statsView: {
    animation: 'slideIn 0.4s ease'
  },
  breakdownSection: {
    marginBottom: '32px'
  },
  breakdownTitle: {
    fontSize: '12px',
    letterSpacing: '3px',
    color: '#666',
    marginBottom: '16px'
  },
  breakdownGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  breakdownCard: {
    background: '#111',
    border: '1px solid #222',
    padding: '16px 20px',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    position: 'relative',
    overflow: 'hidden'
  },
  breakdownIcon: {
    fontSize: '24px'
  },
  breakdownInfo: {
    display: 'flex',
    flexDirection: 'column',
    zIndex: 1
  },
  breakdownName: {
    fontSize: '14px',
    fontWeight: 'bold'
  },
  breakdownCount: {
    fontSize: '12px',
    color: '#666'
  },
  breakdownTime: {
    fontSize: '11px',
    color: '#4DFFB8'
  },
  breakdownBar: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: '3px',
    transition: 'all 0.3s ease'
  },
  weeklySummary: {
    marginTop: '32px'
  },
  weekGrid: {
    display: 'flex',
    gap: '8px'
  },
  weekDay: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px'
  },
  weekDayLabel: {
    fontSize: '10px',
    color: '#666',
    letterSpacing: '1px'
  },
  weekDayIndicator: {
    width: '48px',
    height: '48px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '16px',
    fontWeight: 'bold',
    transition: 'all 0.2s ease'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.9)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '20px'
  },
  modal: {
    background: '#0d0d0d',
    border: '1px solid #333',
    width: '100%',
    maxWidth: '600px',
    maxHeight: '90vh',
    overflow: 'auto',
    animation: 'slideIn 0.3s ease'
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '24px',
    borderBottom: '1px solid #222'
  },
  modalTitle: {
    fontSize: '18px',
    fontFamily: '"Archivo Black", sans-serif',
    letterSpacing: '3px',
    margin: 0
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: '#666',
    fontSize: '32px',
    cursor: 'pointer',
    lineHeight: 1
  },
  modalContent: {
    padding: '24px'
  },
  typeSelector: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    marginBottom: '24px'
  },
  typeBtn: {
    background: 'transparent',
    border: '2px solid #333',
    padding: '16px 8px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
    fontFamily: '"Space Mono", monospace'
  },
  typeBtnIcon: {
    fontSize: '24px'
  },
  typeBtnLabel: {
    fontSize: '10px',
    letterSpacing: '1px'
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
    marginBottom: '16px'
  },
  formGroup: {
    marginBottom: '16px'
  },
  label: {
    display: 'block',
    fontSize: '11px',
    letterSpacing: '1.5px',
    color: '#554640',
    marginBottom: '10px',
    fontWeight: '700',
    textTransform: 'uppercase'
  },
  input: {
    width: '100%',
    background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
    border: 'none',
    color: '#F0E8E4',
    padding: '14px 18px',
    fontSize: '14px',
    borderRadius: '14px',
    boxShadow: '0 4px 15px rgba(85, 70, 64, 0.2)'
  },
  textarea: {
    width: '100%',
    background: 'linear-gradient(145deg, #554640 0%, #463a35 100%)',
    border: 'none',
    color: '#F0E8E4',
    padding: '14px 18px',
    fontSize: '14px',
    borderRadius: '14px',
    resize: 'vertical',
    boxShadow: '0 4px 15px rgba(85, 70, 64, 0.2)'
  },
  exercisesSection: {
    marginBottom: '24px'
  },
  exerciseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginBottom: '12px'
  },
  exerciseItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: '#1a1a1a',
    padding: '12px 16px',
    border: '1px solid #333'
  },
  exerciseName: {
    fontSize: '14px',
    flex: 1
  },
  exerciseDetails: {
    fontSize: '12px',
    color: '#4DFFB8',
    marginRight: '12px'
  },
  removeExerciseBtn: {
    background: 'transparent',
    border: 'none',
    color: '#FF4D4D',
    fontSize: '20px',
    cursor: 'pointer'
  },
  addExerciseForm: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center'
  },
  addExerciseBtn: {
    background: '#4DFFB8',
    border: 'none',
    color: '#000',
    width: '44px',
    height: '44px',
    fontSize: '24px',
    cursor: 'pointer',
    fontFamily: '"Space Mono", monospace'
  },
  moodSelector: {
    display: 'flex',
    gap: '8px'
  },
  moodBtn: {
    width: '44px',
    height: '44px',
    border: '1px solid #333',
    cursor: 'pointer',
    fontSize: '20px',
    transition: 'all 0.2s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  intensitySelector: {
    display: 'flex',
    gap: '4px'
  },
  intensityBtn: {
    width: '32px',
    height: '32px',
    border: '1px solid #333',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  },
  intensityLabel: {
    fontSize: '12px',
    color: '#666',
    marginTop: '8px',
    display: 'block'
  },
  saveBtn: {
    width: '100%',
    padding: '16px',
    background: '#4DFFB8',
    border: 'none',
    color: '#000',
    fontSize: '14px',
    fontWeight: 'bold',
    letterSpacing: '3px',
    cursor: 'pointer',
    marginTop: '24px',
    fontFamily: '"Space Mono", monospace'
  },
  detailHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  },
  detailIcon: {
    fontSize: '36px'
  },
  detailDate: {
    fontSize: '12px',
    color: '#666'
  },
  detailStats: {
    display: 'flex',
    gap: '24px',
    marginBottom: '24px',
    padding: '16px',
    background: '#111',
    border: '1px solid #222'
  },
  detailStat: {
    display: 'flex',
    flexDirection: 'column'
  },
  detailStatValue: {
    fontSize: '28px',
    fontWeight: 'bold',
    color: '#4DFFB8'
  },
  detailStatLabel: {
    fontSize: '10px',
    color: '#666',
    letterSpacing: '1px'
  },
  detailExercises: {
    marginBottom: '24px'
  },
  detailSectionTitle: {
    fontSize: '10px',
    letterSpacing: '3px',
    color: '#666',
    marginBottom: '12px'
  },
  exerciseTable: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  exerciseRow: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 16px',
    background: '#111',
    border: '1px solid #222',
    fontSize: '13px'
  },
  exerciseRowName: {
    fontWeight: 'bold'
  },
  exerciseRowSets: {
    color: '#666'
  },
  exerciseRowReps: {
    color: '#666'
  },
  exerciseRowWeight: {
    color: '#4DFFB8',
    fontWeight: 'bold'
  },
  detailMoodIntensity: {
    display: 'flex',
    gap: '32px',
    marginBottom: '24px',
    padding: '16px',
    background: '#111',
    border: '1px solid #222'
  },
  detailMood: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  detailMoodEmoji: {
    fontSize: '32px'
  },
  detailMoodLabel: {
    fontSize: '14px',
    color: '#666'
  },
  detailIntensity: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: 1
  },
  detailIntensityLabel: {
    fontSize: '12px',
    color: '#666'
  },
  detailIntensityBar: {
    display: 'flex',
    gap: '4px'
  },
  detailIntensitySegment: {
    width: '24px',
    height: '24px'
  },
  detailIntensityValue: {
    fontSize: '12px',
    color: '#fff'
  },
  detailNotes: {
    marginBottom: '24px'
  },
  detailNotesText: {
    fontSize: '14px',
    lineHeight: 1.6,
    color: '#999',
    padding: '16px',
    background: '#111',
    border: '1px solid #222'
  },
  deleteBtn: {
    width: '100%',
    padding: '12px',
    background: 'transparent',
    border: '2px solid #FF4D4D',
    color: '#FF4D4D',
    fontSize: '12px',
    letterSpacing: '2px',
    cursor: 'pointer',
    fontFamily: '"Space Mono", monospace'
  },
  footer: {
    padding: '24px',
    borderTop: '1px solid #222',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '16px',
    marginTop: '48px'
  },
  footerText: {
    fontSize: '10px',
    letterSpacing: '3px',
    color: '#333'
  },
  footerDivider: {
    color: '#222'
  }
};
