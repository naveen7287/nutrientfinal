
export type GoalType = 'lose' | 'maintain' | 'gain';

export interface IngredientItem {
  name: string;
  calories: number;
}

export interface LoggedMeal {
  id: string;
  name: string;
  calories: number;
  timestamp: number;
  image?: string;
}

export interface UserProfile {
  name: string;
  avatar: string;
  age: number;
  gender: 'male' | 'female';
  height: number;
  weight: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very-active';
  goal: GoalType;
  healthIssues: string[];
}
